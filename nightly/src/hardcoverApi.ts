import { Timestamp } from 'firebase-admin/firestore'
import { db } from './firebase.ts'
import { fetchJson } from './http.ts'
import { resolveOnOpenLibrary, type Resolved } from './openLibrary.ts'
import { genresOf } from '../../src/books/genres.ts'

// Outils communs pour parler à Hardcover (tendances et listes par genre).

const ENDPOINT = 'https://api.hardcover.app/v1/graphql'

export type HcBook = {
  id: number; title: string; users_count: number; rating: number | null; ratings_count: number | null
  release_year: number | null; image?: { url: string } | null
  contributions?: { author: { name: string } | null }[]
  cached_contributors?: { author?: { name?: string } }[]
  cached_tags?: unknown   // { Genre: [{ tag: "Romantasy", count: 120, … }], Mood: […], … }
  tagNames?: string[]     // (plan B) les genres donnés par le moteur de recherche
}

// Les champs demandés pour chaque livre
export const BOOK_FIELDS = 'id title users_count rating ratings_count release_year image { url } contributions(limit: 2) { author { name } } cached_tags'

function token() {
  const raw = (process.env.HARDCOVER_TOKEN ?? '').trim()
  if (!raw) throw new Error('Variable HARDCOVER_TOKEN manquante (voir README, « Calcul de nuit »).')
  return raw.toLowerCase().startsWith('bearer ') ? raw : `Bearer ${raw}`
}

export async function graphql<T>(query: string): Promise<T> {
  const result = await fetchJson<{ data?: T; errors?: { message: string }[] }>(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', authorization: token() },
    body: JSON.stringify({ query }),
  })
  if (result.errors?.length) throw new Error(result.errors.map((e) => e.message).join(' ; '))
  return result.data as T
}

// ---- Les genres d'un livre selon les lecteurs de Hardcover ----
// Chaque lecteur peut étiqueter un livre ; cached_tags les donne du plus au moins utilisé.
// On ne garde que les étiquettes vraiment partagées : une personne qui a mis « Fantasy »
// sur une dark romance ne suffit pas à en faire une romantasy.
function topGenreTags(b: HcBook): string[] {
  if (b.tagNames) return b.tagNames.slice(0, 6)
  const tags = b.cached_tags as Record<string, unknown> | null | undefined
  const genre = tags && typeof tags === 'object' ? tags.Genre : null
  if (!Array.isArray(genre)) return []
  const list = genre
    .map((t) => (typeof t === 'string' ? { tag: t, count: null } : { tag: (t as { tag?: string })?.tag, count: (t as { count?: number })?.count ?? null }))
    .filter((t): t is { tag: string; count: number | null } => typeof t.tag === 'string')
  const top = list[0]?.count ?? null
  return list
    .filter((t, i) => i < 8 && (top === null || t.count === null || t.count >= Math.max(2, top * 0.15)))
    .map((t) => t.tag)
}

// Identifiants de genres de l'app (GENRES) ; vide si Hardcover n'a pas d'étiquettes
export const hardcoverGenres = (b: HcBook) => genresOf(topGenreTags(b)).map((g) => g.id)

export const authorsOf = (b: HcBook) =>
  (b.contributions?.map((c) => c.author?.name) ?? b.cached_contributors?.map((c) => c.author?.name) ?? [])
    .filter((n): n is string => !!n)
    .slice(0, 2)

// ---- Le même livre sur Open Library ----
// Il nous faut son identifiant (pour ouvrir sa fiche dans l'app), son titre et sa couverture
// en français, et savoir s'il existe en français. Le résultat est gardé 60 jours dans
// hardcoverBooks/{id} : les nuits suivantes, seuls les nouveaux livres sont cherchés.
const CACHE_DAYS = 60
export async function resolveCached(b: HcBook): Promise<Resolved | null> {
  const ref = db.collection('hardcoverBooks').doc(String(b.id))
  const cached = await ref.get()
  if (cached.exists) {
    const data = cached.data() as { resolved: Resolved | null; at: Timestamp }
    if ((Date.now() - data.at.toMillis()) / 86_400_000 < CACHE_DAYS) return data.resolved
  }
  const resolved = await resolveOnOpenLibrary(b.title, authorsOf(b)[0] ?? '')
  await ref.set({ resolved, at: Timestamp.now() })
  return resolved
}

// Un livre prêt à afficher dans l'app (titre français, lien vers la fiche, genres)
export function toItem(b: HcBook, ol: Resolved | null) {
  const authors = authorsOf(b)
  const hcGenres = hardcoverGenres(b)
  return {
    workId: ol?.workId ?? null,
    title: ol?.title ?? b.title,
    originalTitle: ol?.originalTitle ?? null,
    authors: ol?.authors.length ? ol.authors : authors,
    coverUrl: ol?.coverUrl ?? b.image?.url ?? null,
    year: b.release_year ?? ol?.year ?? null,
    readers: b.users_count,
    rating: b.rating ?? null,
    ratingsCount: b.ratings_count ?? null,
    // Les genres de Hardcover s'il en a ; sinon, faute de mieux, ceux d'Open Library
    genres: hcGenres.length > 0 ? hcGenres : (ol?.genres ?? []),
    hasFrench: ol?.hasFrench ?? false,
  }
}
