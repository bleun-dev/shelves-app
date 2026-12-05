import { Timestamp } from 'firebase-admin/firestore'
import { db } from './firebase.ts'
import { fetchJson, today } from './http.ts'
import { resolveOnOpenLibrary } from './openLibrary.ts'
import { GENRES, genresOf } from '../../src/books/genres.ts'

// Tendances Hardcover.
// L'API de Hardcover ne propose pas de « tendances » toutes faites, mais elle donne, pour
// chaque livre, son nombre de lecteurs (users_count). Chaque nuit, on photographie ce nombre
// pour les livres récents les plus lus ; la tendance = combien de lecteurs un livre a gagnés
// en 7 jours. C'est une vraie mesure de buzz, chez des lecteurs actifs aujourd'hui.

const ENDPOINT = 'https://api.hardcover.app/v1/graphql'
const HISTORY_DAYS = 7
const KEEP_SNAPSHOTS = 10

type HcBook = {
  id: number; title: string; users_count: number; rating: number | null; ratings_count: number | null
  release_year: number | null; image?: { url: string } | null
  contributions?: { author: { name: string } | null }[]
  cached_contributors?: { author?: { name?: string } }[]
  cached_tags?: unknown   // { Genre: [{ tag: "Romantasy", … }], Mood: […], … }
  tagNames?: string[]     // (plan B) les genres donnés par le moteur de recherche
}

// Les genres que les lecteurs de Hardcover ont donnés au livre (« Dark Romance », « Cozy
// Fantasy », « Romantasy »…). Bien plus précis que les sujets d'Open Library.
function hardcoverTags(b: HcBook): string[] {
  if (b.tagNames) return b.tagNames
  const tags = b.cached_tags as Record<string, unknown> | null | undefined
  const genre = tags && typeof tags === 'object' ? tags.Genre : null
  if (!Array.isArray(genre)) return []
  return genre
    .map((t) => (typeof t === 'string' ? t : (t as { tag?: string })?.tag))
    .filter((t): t is string => typeof t === 'string')
}
const hardcoverGenres = (b: HcBook) => genresOf(hardcoverTags(b)).map((g) => g.id)

// Les genres que les livres les plus lus représentent mal : on va les chercher exprès
const NICHE_TAGS = ['Romantasy', 'Dark Romance', 'Cozy Fantasy', 'Cozy']

function token() {
  const raw = (process.env.HARDCOVER_TOKEN ?? '').trim()
  if (!raw) throw new Error('Variable HARDCOVER_TOKEN manquante (voir README, « Calcul de nuit »).')
  return raw.toLowerCase().startsWith('bearer ') ? raw : `Bearer ${raw}`
}

async function graphql<T>(query: string): Promise<T> {
  const result = await fetchJson<{ data?: T; errors?: { message: string }[] }>(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', authorization: token() },
    body: JSON.stringify({ query }),
  })
  if (result.errors?.length) throw new Error(result.errors.map((e) => e.message).join(' ; '))
  return result.data as T
}

// Les livres récents les plus lus.
// Trier tout le catalogue de Hardcover par nombre de lecteurs est trop lourd pour leur
// serveur (erreur 500). On fait donc de petites requêtes : une année de parution à la fois,
// peu de champs. Si ça ne passe toujours pas, on essaie leur moteur de recherche.
async function fetchPopularRecent(): Promise<HcBook[]> {
  // Requête de test, la plus petite possible : si elle échoue, le problème vient du jeton
  // ou de l'accès à l'API, pas de nos requêtes.
  try {
    await graphql<{ __typename: string }>('{ __typename }')
  } catch (error) {
    throw new Error(
      `même la requête de test est refusée (${(error as Error).message}). ` +
      'Vérifie le jeton HARDCOVER_TOKEN (copié en entier, sans « Bearer ») et ses permissions (read:catalog).',
    )
  }
  const year = new Date().getFullYear()
  const years = [year, year - 1, year - 2, year - 3]
  const fields = 'id title users_count rating ratings_count release_year image { url } contributions(limit: 2) { author { name } } cached_tags'

  const books: HcBook[] = []
  const errors: string[] = []
  for (const y of years) {
    try {
      const data = await graphql<{ books: HcBook[] }>(
        `{ books(where: {release_year: {_eq: ${y}}}, order_by: {users_count: desc}, limit: 60) { ${fields} } }`,
      )
      books.push(...data.books)
    } catch (error) {
      errors.push(`${y} → ${(error as Error).message}`)
    }
  }
  if (books.length > 0) {
    if (errors.length) console.warn('  Hardcover : années manquantes :', errors.join(' | '))
    // Les genres de niche (dark romance, cosy…), livres parus ces 4 dernières années
    for (const tag of NICHE_TAGS) {
      try {
        const data = await graphql<{ books: HcBook[] }>(
          `{ books(where: {release_year: {_gte: ${year - 3}}, taggings: {tag: {tag: {_eq: "${tag}"}}}}, order_by: {users_count: desc}, limit: 30) { ${fields} } }`,
        )
        const known = new Set(books.map((b) => b.id))
        const added = data.books.filter((b) => !known.has(b.id))
        books.push(...added)
        console.log(`  Hardcover : « ${tag} » → ${added.length} livres en plus`)
      } catch (error) {
        console.warn(`  Hardcover : recherche par genre « ${tag} » refusée :`, (error as Error).message)
      }
    }
    return books
  }
  console.warn('  Hardcover : requêtes par année refusées :', errors.join(' | '))

  // Plan B : le moteur de recherche de Hardcover, trié par nombre de lecteurs
  const data = await graphql<{ search: { results: { hits?: { document: SearchDoc }[] } } }>(
    `{ search(query: "*", query_type: "Book", per_page: 100, page: 1, sort: "users_count:desc") { results } }`,
  )
  const hits = data.search.results.hits ?? []
  console.log(`  Hardcover : plan B (recherche), ${hits.length} résultats`)
  return hits
    .map(({ document: d }) => ({
      id: Number(d.id), title: d.title, users_count: d.users_count ?? 0, rating: d.rating ?? null,
      ratings_count: d.ratings_count ?? null, release_year: d.release_year ?? null,
      image: d.image?.url ? { url: d.image.url } : null,
      cached_contributors: (d.author_names ?? []).map((name) => ({ author: { name } })),
      tagNames: d.genres ?? [],
    }))
    .filter((b) => (b.release_year ?? 0) >= year - 3)
}

type SearchDoc = {
  id: string; title: string; users_count?: number; rating?: number; ratings_count?: number
  release_year?: number; image?: { url?: string }; author_names?: string[]; genres?: string[]
}

const authorsOf = (b: HcBook) =>
  (b.contributions?.map((c) => c.author?.name) ?? b.cached_contributors?.map((c) => c.author?.name) ?? [])
    .filter((n): n is string => !!n)
    .slice(0, 2)

export async function computeHardcoverTrends() {
  const books = await fetchPopularRecent()

  // 1. La photo du jour : id → nombre de lecteurs (plus le titre, pour la suite)
  const snapshotsRef = db.collection('hardcoverSnapshots')
  await snapshotsRef.doc(today()).set({
    takenAt: Timestamp.now(),
    counts: Object.fromEntries(books.map((b) => [String(b.id), b.users_count])),
  })

  // 2. La photo la plus ancienne gardée, idéalement d'il y a 7 jours
  const all = await snapshotsRef.orderBy('takenAt').get()
  // (la plus récente parmi celles qui ont au moins 7 jours ; sinon la plus ancienne qu'on a)
  const old = [...all.docs].reverse().find((d) => (Date.now() - d.data().takenAt.toMillis()) / 86_400_000 >= HISTORY_DAYS - 0.5)
    ?? all.docs[0]
  const historyDays = Math.round((Date.now() - old.data().takenAt.toMillis()) / 86_400_000)
  const oldCounts: Record<string, number> = old.data().counts ?? {}

  // On ne garde que les 10 dernières photos
  await Promise.all(all.docs.slice(0, Math.max(0, all.docs.length - KEEP_SNAPSHOTS)).map((d) => d.ref.delete()))

  // 3. La tendance : lecteurs gagnés depuis la vieille photo. Tant qu'il n'y a pas
  //    3 jours d'historique (« rodage »), on classe simplement par nombre de lecteurs.
  const warmup = historyDays < 3
  const allRanked = books
    .map((b) => ({ b, growth: b.users_count - (oldCounts[String(b.id)] ?? b.users_count), genres: hardcoverGenres(b) }))
    .sort((x, y) => (warmup ? y.b.users_count - x.b.users_count : y.growth - x.growth || y.b.users_count - x.b.users_count))
  // Les 40 premiers tous genres confondus, plus les 12 premiers de chaque genre :
  // chaque genre de « Parcourir » a ainsi ses propres tendances
  const chosen = new Set(allRanked.slice(0, 40))
  for (const g of GENRES) allRanked.filter((x) => x.genres.includes(g.id)).slice(0, 12).forEach((x) => chosen.add(x))
  const ranked = allRanked.filter((x) => chosen.has(x))

  // 4. Chaque livre est retrouvé sur Open Library : workId, titre français, genres
  const items = []
  for (const { b, growth, genres } of ranked) {
    const authors = authorsOf(b)
    const ol = await resolveOnOpenLibrary(b.title, authors[0] ?? '')
    items.push({
      workId: ol?.workId ?? null,
      title: ol?.title ?? b.title,
      originalTitle: ol?.originalTitle ?? null,
      authors: ol?.authors.length ? ol.authors : authors,
      coverUrl: ol?.coverUrl ?? b.image?.url ?? null,
      year: b.release_year ?? ol?.year ?? null,
      readers: b.users_count,
      growth,
      rating: b.rating ?? null,
      // Genres de Hardcover + ceux d'Open Library
      genres: [...new Set([...genres, ...(ol?.genres ?? [])])],
      hasFrench: ol?.hasFrench ?? false,
    })
  }

  await db.doc('trends/hardcover').set({ items, warmup, historyDays, updatedAt: Timestamp.now() })
  console.log(`✓ Hardcover : ${books.length} livres récents suivis, ${items.length} tendances (historique : ${historyDays} j${warmup ? ', rodage' : ''})`)
  return items
}
