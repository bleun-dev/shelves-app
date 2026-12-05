import {
  collection, doc, onSnapshot, query, Timestamp, where, writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase'
import { activityRef, makeActivity } from '../activity/activities'
import type { BookSummary } from '../books'
import { percentOf, type Progress } from '../shelves/types'

export const MAX_QUOTE = 1000

export type Quote = {
  id: string
  uid: string
  workId: string
  title: string
  coverUrl: string | null
  text: string
  page: number | null          // la page, dans TON édition
  position?: Progress | null   // où dans le livre : « p. 120 / 400 » ou « 45 % » (toutes éditions)
  percent?: number | null      // la même position en %, quand on peut la calculer
  spoiler: boolean
  createdAt: Timestamp
}

// Les citations d'un livre (toutes éditions reliées : jusqu'à 30 IDs), les plus récentes d'abord
export function subscribeToQuotes(workIds: string[], callback: (quotes: Quote[]) => void) {
  const q = query(collection(db, 'quotes'), where('workId', 'in', workIds.slice(0, 30)))
  return onSnapshot(
    q,
    (snapshot) =>
      callback(
        snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }) as Quote)
          .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis()),
      ),
    (error) => console.error('Lecture des citations refusée :', error),
  )
}

// Toutes les citations d'une personne (pour le bilan de l'année)
export function subscribeToUserQuotes(uid: string, callback: (quotes: Quote[]) => void) {
  return onSnapshot(
    query(collection(db, 'quotes'), where('uid', '==', uid)),
    (snapshot) => callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Quote)),
    (error) => console.error('Lecture des citations refusée :', error),
  )
}

// Où se trouve la citation, pour l'afficher : « p. 120 / 400 · 30 % », « à 45 % » ou « p. 120 »
export function quotePlace(q: Pick<Quote, 'page' | 'position' | 'percent'>): string | null {
  const pos = q.position
  if (pos?.unit === 'percent') return `à ${pos.page} %`
  if (pos?.page && pos.total) return `p. ${pos.page} / ${pos.total} · ${percentOf(pos)} %`
  if (pos?.page || q.page) return `p. ${pos?.page ?? q.page}`
  return null
}

export async function addQuote(uid: string, book: BookSummary, text: string, position: Progress | null, spoiler: boolean) {
  const now = Timestamp.now()
  const page = position && position.unit !== 'percent' ? position.page : null
  const percent = position?.unit === 'percent' ? position.page : percentOf(position)
  const ref = doc(collection(db, 'quotes'))
  const batch = writeBatch(db)
  batch.set(ref, {
    uid, workId: book.workId, title: book.title, coverUrl: book.coverUrl,
    text: text.trim(), page, position, percent, spoiler, createdAt: now,
  })
  batch.set(
    activityRef(uid, `quote_${ref.id}`),
    makeActivity(uid, 'quote', book, now, { text, page, spoiler }),
  )
  await batch.commit()
}

export async function deleteQuote(uid: string, id: string) {
  const batch = writeBatch(db)
  batch.delete(doc(db, 'quotes', id))
  batch.delete(activityRef(uid, `quote_${id}`))
  await batch.commit()
}
