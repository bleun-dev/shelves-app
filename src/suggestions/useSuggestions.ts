import { useEffect, useEffectEvent, useState } from 'react'
import { collection, documentId, getDocs, query, where } from 'firebase/firestore'
import { db } from '../firebase'
import { bookProvider, type BookDetails, type BookSummary } from '../books'
import { genresOf, type Genre } from '../books/genres'
import { similarity, specificSubjects } from '../books/ranking'
import { subscribeToStatusEverywhere } from '../shelves/userBooks'
import { keyOf, type UserBook } from '../shelves/types'
import { bookKeyOf } from '../books/combine'

const PER_ROW = 8

// ---- Ressemblance des goûts ----
// Pour chaque ami : à quel point vos notes se ressemblent sur les livres lus tous les deux
// (null = moins de 2 livres notés en commun, on ne peut pas savoir).
export function tasteMatches(myUid: string, rated: UserBook[]): Map<string, number | null> {
  const mine = new Map(rated.filter((e) => e.uid === myUid).map((e) => [keyOf(e), e.rating ?? 0]))
  const pairsByFriend = new Map<string, [number, number][]>()
  for (const e of rated) {
    if (e.uid === myUid) continue
    const myRating = mine.get(keyOf(e))
    const pairs = pairsByFriend.get(e.uid) ?? []
    if (myRating !== undefined) pairs.push([myRating, e.rating ?? 0])
    pairsByFriend.set(e.uid, pairs)
  }
  return new Map([...pairsByFriend].map(([uid, pairs]) => [uid, similarity(pairs)]))
}

// ---- Ce que tu n'aimes pas ----
// Auteurs et genres de tes livres abandonnés ou notés 2★ ou moins, sauf s'ils apparaissent
// aussi dans tes coups de cœur : on ne les propose plus (ou plus en tête).
export type Dislikes = { authors: Set<string>; genres: Set<string> }

export function dislikesOf(myEntries: UserBook[]): Dislikes {
  const liked = myEntries.filter((e) => (e.rating ?? 0) >= 8)
  const disliked = myEntries.filter((e) => e.status === 'abandoned' || (e.rating !== null && e.rating <= 4))
  const likedAuthors = new Set(liked.flatMap((e) => e.authors))
  const genreBalance = new Map<string, number>()
  liked.forEach((e) => e.genre && genreBalance.set(e.genre, (genreBalance.get(e.genre) ?? 0) + 1))
  disliked.forEach((e) => e.genre && genreBalance.set(e.genre, (genreBalance.get(e.genre) ?? 0) - 1))
  return {
    authors: new Set(disliked.flatMap((e) => e.authors).filter((a) => !likedAuthors.has(a))),
    genres: new Set([...genreBalance].filter(([, n]) => n < 0).map(([g]) => g)),
  }
}

// ---- « Tes amis ont adoré » ----
// Les livres notés 4★ ou plus par tes amis, absents de tes étagères. Chaque avis pèse
// selon la ressemblance de vos goûts : l'avis d'une amie aux goûts proches compte plus.
export type FriendPick = {
  book: BookSummary
  raters: { uid: string; rating: number; match: number | null }[]
  score: number
}

export function friendPicks(myUid: string, myBooks: UserBook[], rated: UserBook[], dislikes: Dislikes): FriendPick[] {
  const matches = tasteMatches(myUid, rated)
  const myIds = new Set(myBooks.map((e) => e.workId))
  const myKeys = new Set(myBooks.map(keyOf))
  const byBook = new Map<string, FriendPick>()
  for (const e of rated) {
    if (e.uid === myUid || (e.rating ?? 0) < 8) continue
    const key = keyOf(e)
    if (myIds.has(e.workId) || myKeys.has(key)) continue
    if (e.authors.some((a) => dislikes.authors.has(a))) continue
    const pick = byBook.get(key) ?? {
      book: { workId: e.workId, title: e.title, authors: e.authors, coverUrl: e.coverUrl, year: null },
      raters: [],
      score: 0,
    }
    if (pick.raters.some((r) => r.uid === e.uid)) continue
    const match = matches.get(e.uid) ?? null
    pick.raters.push({ uid: e.uid, rating: e.rating ?? 0, match })
    // Goûts inconnus : poids moyen (0,6). Genre que tu n'aimes pas : poids divisé par 2.
    const weight = (match ?? 0.6) * (e.genre && dislikes.genres.has(e.genre) ? 0.5 : 1)
    pick.score += ((e.rating ?? 0) / 10) * weight
    byBook.set(key, pick)
  }
  return [...byBook.values()].sort((a, b) => b.score - a.score).slice(0, PER_ROW)
}

// ---- Rangées calculées à partir d'Open Library ----
export type DiscoverRows = {
  byAuthor: { author: string; because: string; books: BookSummary[] }[]
  similar: { because: string; books: BookSummary[] }[]
  byGenre: { genre: Genre; books: BookSummary[] } | null
}

const EMPTY: DiscoverRows = { byAuthor: [], similar: [], byGenre: null }

export function useDiscoverSuggestions(myEntries: UserBook[], ready: boolean) {
  const [result, setResult] = useState<{ key: string; rows: DiscoverRows } | null>(null)

  // Clé = ce dont dépendent les suggestions. Tant qu'elle ne change pas, on ne relance rien.
  const key = ready
    ? myEntries
        .filter((e) => e.status === 'read' || e.status === 'abandoned' || e.rating !== null)
        .map((e) => `${e.workId}:${e.status}:${e.rating ?? ''}`)
        .sort()
        .join(',')
    : null

  const load = useEffectEvent(() => loadDiscoverRows(myEntries))

  useEffect(() => {
    if (key === null) return
    let cancelled = false
    load()
      .then((rows) => !cancelled && setResult({ key, rows }))
      .catch((error) => {
        // Open Library injoignable : on affiche quand même la page, sans ces rangées
        console.error('Suggestions indisponibles :', error)
        if (!cancelled) setResult({ key, rows: EMPTY })
      })
    return () => {
      cancelled = true
    }
  }, [key])

  return result?.key === key ? result.rows : null
}

async function loadDiscoverRows(myEntries: UserBook[]): Promise<DiscoverRows> {
  const mine = new Set(myEntries.map((e) => e.workId))
  const myKeys = new Set(myEntries.map(keyOf))
  const dislikes = dislikesOf(myEntries)
  const keep = (books: BookSummary[]) =>
    books
      .filter((b) => !mine.has(b.workId) && !myKeys.has(bookKeyOf(b.title, b.authors)))
      .filter((b) => !b.authors.some((a) => dislikes.authors.has(a)))
      .slice(0, PER_ROW)

  const loved = myEntries
    .filter((e) => (e.rating ?? 0) >= 8)
    .sort((a, b) => (b.finishedAt ?? b.updatedAt).toMillis() - (a.finishedAt ?? a.updatedAt).toMillis())

  // Règle « auteurs » : les 2 auteurs que tu as le plus souvent notés 4★ ou plus,
  // avec le livre qui le justifie (« parce que tu as aimé… »)
  const authorCounts = countBy(loved.filter((e) => e.authors[0]).map((e) => e.authors[0]))
  const topAuthors = topKeys(authorCounts, 2).map((author) => ({
    author,
    because: loved.find((e) => e.authors[0] === author)?.title ?? '',
  }))

  // Les sujets sont dans le cache books/ : on les lit par paquets de 30 (limite de « in »)
  const readIds = myEntries.filter((e) => e.status === 'read').map((e) => e.workId).slice(0, 60)
  const details = await getCachedBooks(readIds)
  const subjectsOf = new Map(details.map((d) => [d.workId, d.subjects ?? []]))

  // Règle « plus comme ça » : pour tes 2 derniers coups de cœur, les livres qui partagent
  // leurs sujets les plus précis (« Opium War », « Shamans »… plutôt que « Fiction »)
  const seeds = loved
    .map((e) => ({ entry: e, subjects: specificSubjects(subjectsOf.get(e.workId) ?? []) }))
    .filter((x) => x.subjects.length > 0)
    .slice(0, 2)

  // Règle « genre » : le genre le plus présent dans tes lectures, sauf s'il te déçoit souvent
  const genreCounts = new Map<string, number>()
  const genresById = new Map<string, Genre>()
  for (const book of details) {
    for (const g of genresOf(book.subjects ?? [])) {
      genreCounts.set(g.id, (genreCounts.get(g.id) ?? 0) + 1)
      genresById.set(g.id, g)
    }
  }
  const topGenreId = topKeys(genreCounts, 3).find((id) => !dislikes.genres.has(id))
  const topGenre = topGenreId ? genresById.get(topGenreId) : undefined

  // Tous les appels à Open Library partent en parallèle
  const [authorRows, similarRows, genreBooks] = await Promise.all([
    Promise.all(
      topAuthors.map(async ({ author, because }) => ({
        author,
        because,
        books: keep(await bookProvider.discover({ author, sort: 'readinglog', limit: 20 })),
      })),
    ),
    Promise.all(
      seeds.map(async ({ entry, subjects }) => {
        const [first, second] = subjects
        const both = `"${first}"${second ? ` subject:"${second}"` : ''}`
        let books = await bookProvider.discover({ subject: both, sort: 'readinglog', limit: 20 })
        // Trop précis : on se contente du premier sujet
        if (books.length < 3 && second) books = await bookProvider.discover({ subject: `"${first}"`, sort: 'readinglog', limit: 20 })
        return { because: entry.title, books: keep(books.filter((b) => b.workId !== entry.workId)) }
      }),
    ),
    topGenre
      ? bookProvider.discover({ subject: topGenre.query, sort: 'readinglog', frenchOnly: true, limit: 20 })
      : Promise.resolve(null),
  ])

  return {
    byAuthor: authorRows.filter((r) => r.books.length > 0),
    similar: similarRows.filter((r) => r.books.length > 0),
    byGenre: topGenre && genreBooks ? { genre: topGenre, books: keep(genreBooks) } : null,
  }
}

export async function getCachedBooks(workIds: string[]): Promise<BookDetails[]> {
  const chunks: string[][] = []
  for (let i = 0; i < workIds.length; i += 30) chunks.push(workIds.slice(i, i + 30))
  const snapshots = await Promise.all(
    chunks.map((ids) => getDocs(query(collection(db, 'books'), where(documentId(), 'in', ids)))),
  )
  return snapshots.flatMap((s) => s.docs.map((d) => d.data() as BookDetails))
}

function countBy(values: string[]) {
  const counts = new Map<string, number>()
  values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1))
  return counts
}

function topKeys(counts: Map<string, number>, n: number) {
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k)
}

// ---- « Vous voulez tous les deux le lire » ----
// Les livres de ta pile « À lire » qu'au moins un ami a aussi dans la sienne
// (toutes éditions confondues grâce à la clé titre + auteur).
export type SharedToRead = { book: BookSummary; friends: string[] }

export function useSharedToRead(myUid: string, onlyWith?: string): SharedToRead[] {
  const [toRead, setToRead] = useState<UserBook[]>([])
  useEffect(() => subscribeToStatusEverywhere('to_read', setToRead), [])

  const mine = toRead.filter((e) => e.uid === myUid)
  const byKey = new Map(mine.map((e) => [keyOf(e), { e, friends: new Set<string>() }]))
  for (const e of toRead) {
    if (e.uid === myUid || (onlyWith && e.uid !== onlyWith)) continue
    byKey.get(keyOf(e))?.friends.add(e.uid)
  }
  return [...byKey.values()]
    .filter((x) => x.friends.size > 0)
    .map(({ e, friends }) => ({
      book: { workId: e.workId, title: e.title, authors: e.authors, coverUrl: e.coverUrl, year: null },
      friends: [...friends],
    }))
    .sort((a, b) => b.friends.length - a.friends.length)
}
