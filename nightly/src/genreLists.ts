import { Timestamp } from 'firebase-admin/firestore'
import { db } from './firebase.ts'
import { sleep } from './http.ts'
import { GENRES } from '../../src/books/genres.ts'
import { BOOK_FIELDS, graphql, hardcoverGenres, resolveCached, toItem, type HcBook } from './hardcoverApi.ts'

// « Populaires » et « Mieux notés » de chaque genre, d'après Hardcover.
// Pour chaque genre : les 100 livres les plus lus parmi ceux que les lecteurs ont étiquetés
// ainsi. Populaires = les plus lus ; Mieux notés = les meilleures notes, en tenant compte du
// nombre d'avis. Rangés dans trends/genre-{id}, que l'app lit tels quels.

// Les étiquettes Hardcover de chaque genre de l'app
const TAGS: Record<string, string[]> = {
  fantasy: ['Fantasy'],
  romantasy: ['Romantasy'],
  darkromance: ['Dark Romance'],
  romance: ['Romance'],
  cosy: ['Cozy Fantasy', 'Cozy Romance'],
  sf: ['Science Fiction'],
  policier: ['Mystery', 'Crime'],
  thriller: ['Thriller'],
  historique: ['Historical Fiction'],
  horreur: ['Horror'],
  ya: ['Young Adult'],
  manga: ['Manga', 'Graphic Novels', 'Comics'],
}
const POOL = 100        // livres examinés par genre
const PER_LIST = 40     // gardés par liste (l'app en affiche 30 après le filtre de langue)
const MIN_RATINGS = 15  // en dessous, une note ne veut pas dire grand-chose

// Note « bayésienne » : un livre noté 4,8 par 3 personnes ne passe pas devant un livre noté
// 4,5 par 3 000. Chaque note est tirée vers la moyenne du genre, d'autant plus qu'elle a peu d'avis.
function bayesian(books: HcBook[]) {
  const rated = books.filter((b) => b.rating && (b.ratings_count ?? 0) >= MIN_RATINGS)
  if (rated.length === 0) return []
  const mean = rated.reduce((s, b) => s + (b.rating ?? 0), 0) / rated.length
  const counts = rated.map((b) => b.ratings_count ?? 0).sort((a, b) => a - b)
  const weight = counts[Math.floor(counts.length / 2)] // le nombre d'avis médian
  const score = (b: HcBook) => (weight * mean + (b.ratings_count ?? 0) * (b.rating ?? 0)) / (weight + (b.ratings_count ?? 0))
  return [...rated].sort((a, b) => score(b) - score(a))
}

async function listsFor(genreId: string, tags: string[]) {
  const data = await graphql<{ books: HcBook[] }>(
    `{ books(where: {taggings: {tag: {tag: {_in: ${JSON.stringify(tags)}}}}, users_count: {_gte: 20}}, order_by: {users_count: desc}, limit: ${POOL}) { ${BOOK_FIELDS} } }`,
  )
  // On écarte les livres où cette étiquette est marginale (posée par une ou deux personnes)
  const books = data.books.filter((b) => {
    const genres = hardcoverGenres(b)
    return genres.length === 0 || genres.includes(genreId)
  })
  const popular = books.slice(0, PER_LIST)
  const rated = bayesian(books).slice(0, PER_LIST)

  const resolved = new Map<number, Awaited<ReturnType<typeof resolveCached>>>()
  for (const b of [...popular, ...rated]) {
    if (!resolved.has(b.id)) resolved.set(b.id, await resolveCached(b))
  }
  // Sans fiche Open Library, on ne peut pas ouvrir le livre dans l'app : on le laisse de côté
  const items = (list: HcBook[]) => list.map((b) => toItem(b, resolved.get(b.id) ?? null)).filter((i) => i.workId)
  return { popular: items(popular), rated: items(rated), examined: data.books.length, kept: books.length }
}

export async function computeGenreLists() {
  let done = 0
  const failed: string[] = []
  for (const genre of GENRES) {
    const tags = TAGS[genre.id]
    if (!tags) continue
    try {
      const { popular, rated, examined, kept } = await listsFor(genre.id, tags)
      await db.doc(`trends/genre-${genre.id}`).set({ popular, rated, updatedAt: Timestamp.now() })
      console.log(`  ${genre.label} : ${examined} livres examinés, ${kept} gardés → ${popular.length} populaires, ${rated.length} mieux notés`)
      done++
    } catch (error) {
      failed.push(genre.label)
      console.warn(`  ${genre.label} : refusé par Hardcover :`, (error as Error).message)
    }
    await sleep(1000) // Hardcover limite le nombre de requêtes par minute
  }
  console.log(`✓ Listes par genre : ${done} genres à jour${failed.length ? `, échec pour ${failed.join(', ')}` : ''}`)
  if (done === 0) throw new Error('aucun genre n’a pu être calculé (voir les messages ci-dessus)')
}
