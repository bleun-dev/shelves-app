import {
  arrayRemove, arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, Timestamp,
  updateDoc, where, writeBatch, type Query, type DocumentData,
} from 'firebase/firestore'
import { bookKeyOf } from '../books/combine'
import { setStatus } from '../shelves/userBooks'
import { db } from '../firebase'
import { activityRef, makeActivity } from '../activity/activities'
import type { BookSummary } from '../books'

// Une lecture commune : plusieurs amis lisent le même livre en même temps,
// suivent la progression de chacun et discutent sans se spoiler.
export type BuddyRead = {
  id: string
  workId: string
  title: string
  authors: string[]
  coverUrl: string | null
  createdBy: string
  members: string[]          // ceux qui participent
  invited: string[]          // ceux qu'on a invités (ils peuvent rejoindre)
  createdAt: Timestamp
}

// Un message de discussion, avec la page où en était son auteur
export type BuddyMessage = {
  id: string
  authorUid: string
  text: string
  page: number | null
  percent: number | null
  createdAt: Timestamp
}

function listen(q: Query<DocumentData>, callback: (reads: BuddyRead[]) => void) {
  return onSnapshot(
    q,
    (snapshot) =>
      callback(
        snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }) as BuddyRead)
          .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis()),
      ),
    (error) => console.error('Lecture des lectures communes refusée :', error),
  )
}

export function subscribeToMyBuddyReads(uid: string, callback: (reads: BuddyRead[]) => void) {
  return listen(query(collection(db, 'buddyReads'), where('members', 'array-contains', uid)), callback)
}

export function subscribeToInvitations(uid: string, callback: (reads: BuddyRead[]) => void) {
  return listen(query(collection(db, 'buddyReads'), where('invited', 'array-contains', uid)), (reads) =>
    callback(reads.filter((r) => !r.members.includes(uid))),
  )
}

export function subscribeToBuddyReadsForBook(workIds: string[], callback: (reads: BuddyRead[]) => void) {
  return listen(query(collection(db, 'buddyReads'), where('workId', 'in', workIds.slice(0, 30))), callback)
}

export function subscribeToBuddyRead(id: string, callback: (read: BuddyRead | null) => void) {
  return onSnapshot(
    doc(db, 'buddyReads', id),
    (snap) => callback(snap.exists() ? ({ id: snap.id, ...snap.data() } as BuddyRead) : null),
    (error) => console.error('Lecture commune refusée :', error),
  )
}

type BuddyBook = Pick<BookSummary, 'workId' | 'title' | 'authors' | 'coverUrl'>

// Rejoindre ou lancer une lecture commune range le livre dans « À lire »… sauf s'il est
// déjà dans ta bibliothèque (même dans une autre édition) : il reste alors où il était.
async function ensureOnShelf(uid: string, book: BuddyBook) {
  if ((await getDoc(doc(db, 'userBooks', `${uid}_${book.workId}`))).exists()) return
  const sameBook = await getDocs(query(collection(db, 'userBooks'),
    where('uid', '==', uid), where('bookKey', '==', bookKeyOf(book.title, book.authors)), limit(1)))
  if (!sameBook.empty) return
  await setStatus(uid, { ...book, year: null }, null, 'to_read')
}

export async function createBuddyRead(uid: string, book: BookSummary, invited: string[]): Promise<string> {
  const now = Timestamp.now()
  const ref = doc(collection(db, 'buddyReads'))
  const batch = writeBatch(db)
  batch.set(ref, {
    workId: book.workId, title: book.title, authors: book.authors, coverUrl: book.coverUrl,
    createdBy: uid, members: [uid], invited, createdAt: now,
  })
  batch.set(activityRef(uid, `buddy_${ref.id}`), makeActivity(uid, 'buddy', book, now))
  await batch.commit()
  await ensureOnShelf(uid, book)
  return ref.id
}

// arrayUnion / arrayRemove : ajoute ou retire SEULEMENT toi, sans réécrire la liste
// (deux amis qui rejoignent en même temps ne s'écrasent pas)
export async function joinBuddyRead(read: BuddyRead, uid: string) {
  await updateDoc(doc(db, 'buddyReads', read.id), { members: arrayUnion(uid) })
  await ensureOnShelf(uid, read)
}
export const leaveBuddyRead = (id: string, uid: string) =>
  updateDoc(doc(db, 'buddyReads', id), { members: arrayRemove(uid) })
export const inviteToBuddyRead = (id: string, uids: string[]) =>
  updateDoc(doc(db, 'buddyReads', id), { invited: arrayUnion(...uids) })
export const deleteBuddyRead = (id: string) => deleteDoc(doc(db, 'buddyReads', id))

export function subscribeToMessages(id: string, callback: (messages: BuddyMessage[]) => void) {
  return onSnapshot(
    query(collection(db, 'buddyReads', id, 'messages'), orderBy('createdAt')),
    (snapshot) => callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as BuddyMessage)),
    (error) => console.error('Lecture des messages refusée :', error),
  )
}

export async function sendMessage(id: string, authorUid: string, text: string, page: number | null, percent: number | null) {
  const ref = doc(collection(db, 'buddyReads', id, 'messages'))
  await writeBatch(db).set(ref, { authorUid, text: text.trim(), page, percent, createdAt: Timestamp.now() }).commit()
}

export const deleteMessage = (id: string, messageId: string) =>
  deleteDoc(doc(db, 'buddyReads', id, 'messages', messageId))
