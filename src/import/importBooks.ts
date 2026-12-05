import { doc, Timestamp, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { bookProvider, type BookSummary } from '../books'
import { bookKeyOf, rankByQuery } from '../books/combine'
import { findGoogleByIsbn } from '../books/googleBooks'
import { keyOf, type UserBook } from '../shelves/types'
import type { ImportRow } from './parse'

// Retrouve chaque livre de l'export dans le catalogue de l'app, puis l'ajoute à la
// bibliothèque. L'import n'écrit AUCUNE activité : le fil des amies n'est pas inondé.

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const lastName = (a: string) => norm(a).split(' ').pop() ?? ''

// Le résultat de recherche correspond-il bien à la ligne (titre proche, même auteur) ?
function matches(book: BookSummary, row: ImportRow) {
  const want = norm(row.title).slice(0, 18)
  const titles = [book.title, book.originalTitle].filter(Boolean).map((t) => norm(t as string))
  const titleOk = titles.some((t) => t.startsWith(want) || want.startsWith(t.slice(0, 18)))
  const authorOk = row.authors.length === 0 || book.authors.length === 0
    || book.authors.some((a) => row.authors.some((r) => lastName(a) === lastName(r)))
  return titleOk && authorOk
}

// Open Library d'abord (gratuit et sans quota), Google Books seulement en dernier recours :
// son quota quotidien est partagé par tout le groupe.
export async function resolveRow(row: ImportRow): Promise<BookSummary | null> {
  if (row.isbn) {
    const byIsbn = await bookProvider.findByIsbn(row.isbn).catch(() => null)
    if (byIsbn) return { ...byIsbn, title: row.title, authors: row.authors.length ? row.authors : byIsbn.authors }
  }
  const query = `${row.title} ${row.authors[0] ?? ''}`.trim()
  const found = await bookProvider.search(query).catch(() => [] as BookSummary[])
  const best = rankByQuery(found, row.title).find((b) => matches(b, row))
  if (best) return best
  if (row.isbn) {
    const google = await findGoogleByIsbn(row.isbn).catch(() => null)
    if (google) return { ...google, title: row.title, authors: row.authors.length ? row.authors : google.authors }
  }
  return null
}

// L'entrée de bibliothèque créée pour un livre importé (marquée `imported`)
function entryFor(uid: string, row: ImportRow, book: BookSummary): UserBook {
  const now = Timestamp.now()
  const title = row.title || book.title
  const authors = row.authors.length ? row.authors : book.authors
  const added = row.addedAt ? Timestamp.fromDate(row.addedAt) : null
  return {
    uid,
    workId: book.workId,
    status: row.status,
    rating: row.rating,
    review: row.review,
    tags: row.tags,
    bookKey: bookKeyOf(title, authors),
    genre: null,
    reviewSpoiler: row.reviewSpoiler,
    progress: null,
    owned: row.owned,
    lentTo: null,
    lentAt: null,
    reactions: {},
    startedAt: row.status === 'to_read' ? null : added,
    finishedAt: row.finishedAt ? Timestamp.fromDate(row.finishedAt) : null,
    // Date d'ajout sur Goodreads / Babelio : le tri « Ajout récent » garde ton ordre d'origine
    shelvedAt: row.addedAt ? Timestamp.fromDate(row.addedAt) : row.finishedAt ? Timestamp.fromDate(row.finishedAt) : null,
    updatedAt: now,
    title,
    authors,
    coverUrl: book.coverUrl,
    imported: true,
  }
}

export type ImportProgress = {
  done: number
  total: number
  added: number
  current: string | null
  notFound: ImportRow[]
  duplicates: number
}

// Lance l'import : 3 recherches à la fois, écritures par paquets de 20.
// Les livres déjà dans ta bibliothèque (même œuvre ou autre édition) sont laissés tels quels.
export async function importRows(
  uid: string, rows: ImportRow[], existing: UserBook[], onProgress: (p: ImportProgress) => void,
) {
  const seenWorks = new Set(existing.map((e) => e.workId))
  const seenKeys = new Set(existing.map((e) => keyOf(e)))
  const progress: ImportProgress = { done: 0, total: rows.length, added: 0, current: null, notFound: [], duplicates: 0 }
  let pending: UserBook[] = []

  const flush = async () => {
    if (pending.length === 0) return
    const batch = writeBatch(db)
    for (const e of pending) batch.set(doc(db, 'userBooks', `${uid}_${e.workId}`), e)
    const count = pending.length
    pending = []
    await batch.commit()
    progress.added += count
    onProgress({ ...progress })
  }

  const queue = [...rows]
  const worker = async () => {
    for (let row = queue.shift(); row; row = queue.shift()) {
      progress.current = row.title
      onProgress({ ...progress })
      const key = bookKeyOf(row.title, row.authors)
      if (seenKeys.has(key)) {
        progress.duplicates++
      } else {
        const book = await resolveRow(row)
        if (!book) {
          progress.notFound.push(row)
        } else if (seenWorks.has(book.workId) || seenKeys.has(bookKeyOf(book.title, book.authors))) {
          progress.duplicates++
        } else {
          seenWorks.add(book.workId)
          seenKeys.add(key)
          pending.push(entryFor(uid, row, book))
          if (pending.length >= 20) await flush()
        }
      }
      progress.done++
      onProgress({ ...progress })
    }
  }
  await Promise.all([worker(), worker(), worker()])
  await flush()
  progress.current = null
  onProgress({ ...progress })
  return progress
}
