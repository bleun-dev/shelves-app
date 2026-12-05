import { useQuery } from '@tanstack/react-query'
import { doc, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { bookProvider, type BookDetails, type BookSummary } from '../books'
import { bookKeyOf } from '../books/combine'
import { genreById, genresOf, type Genre } from '../books/genres'
import { isGoogleId } from '../books/googleBooks'
import { formatRating, keyOf, type UserBook } from '../shelves/types'
import type { ReadingLanguage } from '../users/useUsers'
import { getCachedBooks, type Dislikes } from './useSuggestions'

// ---- « En ce moment, j'ai envie de… » ----
// On choisit 1 à 3 genres ; Pour toi propose alors, pour chacun, une rangée qui mélange
// ta pile « À lire », les coups de cœur de tes amies et des découvertes, puis tes propres
// coups de cœur à relire.

const MAX_TO_READ = 120   // livres de ta pile examinés (les plus récents)
const MAX_LOVED = 60      // coups de cœur examinés pour « À relire »
const MAX_FETCH = 15      // fiches inconnues récupérées par visite (livres importés)
const MAX_FRIENDS = 90    // livres d'amies sans genre enregistré examinés

const sinceOf = (e: UserBook) => (e.finishedAt ?? e.startedAt ?? e.updatedAt).toMillis()
const summary = (e: UserBook): BookSummary => ({ workId: e.workId, title: e.title, authors: e.authors, coverUrl: e.coverUrl, year: null })

// Les genres de chaque livre, d'après sa fiche (books/{workId}). Les livres importés n'ont
// souvent pas encore de fiche : on en récupère quelques-unes à chaque visite sur Open Library
// et on les enregistre pour tout le groupe. La liste se complète donc au fil des visites.
async function loadGenres(ids: string[], fetchable: UserBook[]): Promise<Map<string, string[]>> {
  const cached = await getCachedBooks(ids)
  const index = new Map(cached.map((b) => [b.workId, genresOf(b.subjects ?? []).map((g) => g.id)]))
  const unknown = fetchable.filter((e) => !index.has(e.workId) && !isGoogleId(e.workId)).slice(0, MAX_FETCH)
  for (let i = 0; i < unknown.length; i += 5) {
    await Promise.all(unknown.slice(i, i + 5).map(async (e) => {
      try {
        const fetched = await bookProvider.getDetails(e.workId)
        const translated = e.title !== fetched.title
        const book: BookDetails = {
          workId: e.workId,
          title: e.title,
          originalTitle: translated ? fetched.title : null,
          originalCoverUrl: translated ? fetched.coverUrl : null,
          authors: e.authors.length ? e.authors : fetched.authors,
          coverUrl: e.coverUrl ?? fetched.coverUrl,
          year: fetched.year,
          isbn: null,
          description: fetched.description,
          subjects: fetched.subjects,
          descriptionSource: fetched.descriptionSource,
          enriched: false, // la fiche sera complétée (résumé français…) à sa première ouverture
        }
        await setDoc(doc(db, 'books', e.workId), book)
        index.set(e.workId, genresOf(book.subjects ?? []).map((g) => g.id))
      } catch {
        // Open Library ne répond pas pour ce livre : on réessaiera à la prochaine visite
      }
    }))
  }
  return index
}

function useGenreIndex(name: string, entries: UserBook[], fetchable: UserBook[], enabled: boolean) {
  const ids = [...new Set(entries.map((e) => e.workId))].sort()
  const query = useQuery({
    queryKey: ['genreIndex', name, ids.join(',')],
    enabled: enabled && ids.length > 0,
    staleTime: 3600_000,
    queryFn: () => loadGenres(ids, fetchable),
  })
  const index = query.data
  return (e: UserBook): string[] => index?.get(e.workId) ?? (e.genre ? [e.genre] : [])
}

// ---- Suggestion automatique : tes 3 dernières lectures ont un genre en commun ----
export function useRecentGenre(mine: UserBook[], chosen: string[]): Genre | null {
  const recent = mine
    .filter((e) => e.status === 'read' || e.status === 'reading')
    .sort((a, b) => sinceOf(b) - sinceOf(a))
    .slice(0, 3)
  const genresFor = useGenreIndex('recent', recent, recent, recent.length === 3)
  if (recent.length < 3) return null
  const [first, ...rest] = recent.map(genresFor)
  // Dans l'ordre de genresOf : la romantasy passe avant la fantasy et la romance
  const common = first.find((id) => rest.every((g) => g.includes(id)))
  return common && !chosen.includes(common) ? genreById(common) ?? null : null
}

// ---- Les rangées ----
export type MoodItem = { book: BookSummary; caption?: string; reason?: string; noActions?: boolean }
export type MoodRow = { genre: Genre; items: MoodItem[]; reread: MoodItem[] }

export function useMoodRows({ myUid, mine, rated, chosen, language, dislikes, hidden, nameOf }: {
  myUid: string
  mine: UserBook[]
  rated: UserBook[]                 // toutes les notes du groupe (useAllRatings)
  chosen: string[]                  // les genres de l'envie du moment
  language: ReadingLanguage
  dislikes: Dislikes
  hidden: (book: BookSummary) => boolean // « Pas pour moi »
  nameOf: (uid: string) => string
}): MoodRow[] | null {
  const active = chosen.length > 0
  const toRead = mine.filter((e) => e.status === 'to_read').sort((a, b) => sinceOf(b) - sinceOf(a)).slice(0, MAX_TO_READ)
  const loved = mine.filter((e) => e.status === 'read' && (e.rating ?? 0) >= 8).slice(0, MAX_LOVED)
  const myGenres = useGenreIndex('mine', [...toRead, ...loved], toRead, active)

  // Livres notés 4★+ par tes amies ; ceux sans genre enregistré sont cherchés dans le cache
  const friendLoved = rated.filter((e) => e.uid !== myUid && (e.rating ?? 0) >= 8)
  const friendGenres = useGenreIndex('friends', friendLoved.filter((e) => !e.genre).slice(0, MAX_FRIENDS), [], active)

  const frenchOnly = language === 'fr'
  const englishOnly = language === 'en'
  const discovered = useQuery({
    queryKey: ['moodDiscover', chosen.join(','), language],
    enabled: active,
    staleTime: 6 * 3600_000,
    queryFn: async ({ signal }) => Object.fromEntries(await Promise.all(chosen.map(async (id) => {
      const genre = genreById(id)
      const books = genre
        ? await bookProvider.discover({ subject: genre.query, sort: 'readinglog', frenchOnly, englishOnly, limit: 30 }, signal).catch(() => [])
        : []
      return [id, books] as const
    }))),
  })

  if (!active) return []
  if (!discovered.data) return null

  const myIds = new Set(mine.map((e) => e.workId))
  const myKeys = new Set(mine.map(keyOf))
  const notMine = (b: BookSummary) => !myIds.has(b.workId) && !myKeys.has(bookKeyOf(b.title, b.authors))
  const liked = (b: BookSummary) => !b.authors.some((a) => dislikes.authors.has(a)) && !hidden(b)

  return chosen.flatMap((id) => {
    const genre = genreById(id)
    if (!genre) return []
    const seen = new Set<string>()
    const once = (b: BookSummary) => {
      const key = bookKeyOf(b.title, b.authors)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    }

    // 1. Ta pile « À lire » : ce que tu as déjà sous la main
    const pile: MoodItem[] = toRead.filter((e) => myGenres(e).includes(id)).map(summary).filter(once).slice(0, 8)
      .map((book) => ({ book, reason: 'Dans ta pile', noActions: true }))

    // 2. Les coups de cœur de tes amies dans ce genre (le plus aimé d'abord)
    const byFriend = new Map<string, { book: BookSummary; raters: UserBook[] }>()
    for (const e of friendLoved) {
      const genres = e.genre ? [e.genre, ...friendGenres(e)] : friendGenres(e)
      if (!genres.includes(id)) continue
      const book = summary(e)
      if (!notMine(book) || !liked(book)) continue
      const key = keyOf(e)
      const cur = byFriend.get(key) ?? { book, raters: [] }
      if (!cur.raters.some((r) => r.uid === e.uid)) cur.raters.push(e)
      byFriend.set(key, cur)
    }
    const friends: MoodItem[] = [...byFriend.values()]
      .sort((a, b) => b.raters.length - a.raters.length || (b.raters[0].rating ?? 0) - (a.raters[0].rating ?? 0))
      .filter((x) => once(x.book)).slice(0, 8)
      .map(({ book, raters }) => ({ book, caption: raters.map((r) => `${nameOf(r.uid)} ${formatRating(r.rating ?? 0)}★`).join(', ') }))

    // 3. Des découvertes pour compléter la rangée
    const discoveries: MoodItem[] = (discovered.data[id] ?? []).filter((b) => notMine(b) && liked(b) && once(b))
      .slice(0, Math.max(4, 16 - pile.length - friends.length))
      .map((book) => ({ book }))

    // À relire : tes propres coups de cœur dans ce genre
    const reread: MoodItem[] = loved.filter((e) => myGenres(e).includes(id))
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
      .map((e) => ({ book: summary(e), caption: `${formatRating(e.rating ?? 0)}★`, noActions: true }))
      .slice(0, 12)

    return [{ genre, items: [...pile, ...friends, ...discoveries], reread }]
  })
}
