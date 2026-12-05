import {
  collection, doc, getDoc, onSnapshot, query, Timestamp, where, writeBatch, type DocumentData, type Query,
} from 'firebase/firestore'
import { logReading } from './sessions'
import { db } from '../firebase'
import type { BookSummary } from '../books'
import { activityRef, makeActivity } from '../activity/activities'
import { bookKeyOf } from '../books/combine'
import { genresOf } from '../books/genres'
import { computeDates } from './dates'
import type { Progress, Status, UserBook } from './types'

// L'ID est uid_workId : une seule entrée possible par personne et par livre
export function userBookId(uid: string, workId: string): string {
  return `${uid}_${workId}`
}

function entryRef(uid: string, workId: string) {
  return doc(db, 'userBooks', userBookId(uid, workId))
}

// Les anciennes entrées (créées avant l'ajout des tags) n'ont pas de champ tags
function toUserBook(data: DocumentData): UserBook {
  return { ...data, tags: data.tags ?? [], reactions: data.reactions ?? {} } as UserBook
}

// Les entrées modifiées depuis une date (tendances du groupe)
export function subscribeToRecentEntries(since: Timestamp, callback: (entries: UserBook[]) => void) {
  return listen(query(collection(db, 'userBooks'), where('updatedAt', '>=', since)), callback)
}

// Toutes les entrées notées, tous amis confondus (classements et ressemblance des goûts)
export function subscribeToRated(callback: (entries: UserBook[]) => void) {
  return listen(query(collection(db, 'userBooks'), where('rating', '>=', 1)), callback)
}

// Toutes les entrées d'un statut donné, tous amis confondus (ex. les « À lire » de tout le monde)
export function subscribeToStatusEverywhere(status: Status, callback: (entries: UserBook[]) => void) {
  return listen(query(collection(db, 'userBooks'), where('status', '==', status)), callback)
}

// Les livres que tes amis t'ont prêtés (lentTo = toi), en temps réel
export function subscribeToBorrowed(uid: string, callback: (entries: UserBook[]) => void) {
  return listen(query(collection(db, 'userBooks'), where('lentTo', '==', uid)), callback)
}

function listen(q: Query<DocumentData>, callback: (entries: UserBook[]) => void) {
  return onSnapshot(
    q,
    (snapshot) => callback(snapshot.docs.map((d) => toUserBook(d.data()))),
    (error) => console.error('Lecture des étagères refusée :', error),
  )
}

// Toutes les entrées (tous les amis) pour un livre et ses éditions regroupées (30 max)
export function subscribeToBookEntries(workIds: string[], callback: (entries: UserBook[]) => void) {
  return listen(query(collection(db, 'userBooks'), where('workId', 'in', workIds.slice(0, 30))), callback)
}

// Toutes les entrées qui ont la même clé titre + auteur (éditions différentes du même livre)
export function subscribeToBookKey(bookKey: string, callback: (entries: UserBook[]) => void) {
  return listen(query(collection(db, 'userBooks'), where('bookKey', '==', bookKey)), callback)
}

// Toutes les entrées d'une personne (ses étagères), en temps réel
export function subscribeToUserEntries(uid: string, callback: (entries: UserBook[]) => void) {
  return listen(query(collection(db, 'userBooks'), where('uid', '==', uid)), callback)
}

// ---- Écritures ----
// Chaque action écrit l'entrée ET l'activité du fil dans un writeBatch :
// les deux réussissent ensemble ou échouent ensemble, jamais l'un sans l'autre.

// La progression quand le statut change
function nextProgress(previous: UserBook | null, status: Status, pageCount: number | null): Progress | null {
  const total = previous?.progress?.total ?? pageCount ?? null
  switch (status) {
    case 'to_read':
      return null
    case 'reading':
      return previous?.status === 'reading' && previous.progress ? previous.progress : { page: 0, total }
    case 'read':
      return { page: total ?? previous?.progress?.page ?? 0, total, unit: previous?.progress?.unit ?? 'pages' }
    case 'abandoned':
      return previous?.progress ?? null
  }
}

// `book` peut porter ses sujets et son nombre de pages (fiche livre complète)
type ShelfBook = BookSummary & { subjects?: string[]; pageCount?: number | null }

export async function setStatus(
  uid: string, book: ShelfBook, previous: UserBook | null, status: Status,
) {
  if (previous?.status === status) return
  const now = Timestamp.now()
  // Si tu as déjà ce livre sous une autre édition, on garde TON entrée existante
  // (même ID) au lieu d'en créer une deuxième
  const workId = previous?.workId ?? book.workId
  const entry: UserBook = {
    uid,
    workId,
    status,
    rating: previous?.rating ?? null,
    review: previous?.review ?? null,
    tags: previous?.tags ?? [],
    bookKey: bookKeyOf(book.title, book.authors),
    genre: genresOf(book.subjects ?? [])[0]?.id ?? previous?.genre ?? null,
    reviewSpoiler: previous?.reviewSpoiler ?? false,
    progress: nextProgress(previous, status, book.pageCount ?? null),
    owned: previous?.owned ?? false,
    lentTo: previous?.lentTo ?? null,
    lentAt: previous?.lentAt ?? null,
    reactions: previous?.reactions ?? {},
    ...computeDates(previous, status, now),
    shelvedAt: now,
    updatedAt: now,
    title: book.title,
    authors: book.authors,
    coverUrl: book.coverUrl,
  }
  const batch = writeBatch(db)
  batch.set(entryRef(uid, workId), entry)
  batch.set(
    activityRef(uid, `${workId}_status`),
    makeActivity(uid, 'status', entry, now, { status }),
  )
  await batch.commit()
  // Finir un livre compte comme un jour de lecture (flamme, journal)
  if (status === 'read') {
    await logReading(uid, workId, entry.title, previous?.progress, entry.progress ?? { page: 0, total: null }, true).catch(console.error)
  }
}

export async function setRating(entry: UserBook, rating: number | null) {
  const now = Timestamp.now()
  const batch = writeBatch(db)
  batch.update(entryRef(entry.uid, entry.workId), { rating, updatedAt: now })
  const activity = activityRef(entry.uid, `${entry.workId}_rating`)
  if (rating === null) batch.delete(activity)
  else batch.set(activity, makeActivity(entry.uid, 'rating', entry, now, { rating }))
  await batch.commit()
}

export async function setReview(entry: UserBook, text: string, spoiler: boolean) {
  const review = text.trim() === '' ? null : text.trim()
  const now = Timestamp.now()
  const batch = writeBatch(db)
  // reviewedAt : date de la première publication (gardée quand on corrige sa critique)
  const reviewedAt = review === null ? null : entry.review ? (entry.reviewedAt ?? now) : now
  batch.update(entryRef(entry.uid, entry.workId), { review, reviewSpoiler: spoiler, reviewedAt, updatedAt: now })
  const activity = activityRef(entry.uid, `${entry.workId}_review`)
  if (review === null) batch.delete(activity)
  else batch.set(activity, makeActivity(entry.uid, 'review', entry, now, { text: review, spoiler }))
  await batch.commit()
}

// Annule un changement de statut : remet l'entrée exactement comme avant
// (ou retire le livre s'il n'était pas sur tes étagères)
export async function restoreEntry(uid: string, workId: string, previous: UserBook | null) {
  if (!previous) return removeFromShelves(uid, workId)
  const batch = writeBatch(db)
  batch.set(entryRef(uid, previous.workId), previous)
  batch.set(
    activityRef(uid, `${previous.workId}_status`),
    makeActivity(uid, 'status', previous, previous.updatedAt, { status: previous.status }),
  )
  await batch.commit()
}

// Où tu en es dans le livre (pas d'activité dans le fil : ce serait trop bavard)
// Met à jour la page (ou le %) et note la lecture du jour dans le journal (flamme, historique)
export async function setProgress(entry: UserBook, page: number, total: number | null, unit: 'pages' | 'percent' = 'pages') {
  const clean = Math.max(0, Math.round(page))
  const progress: Progress = unit === 'percent'
    ? { page: Math.min(clean, 100), total: 100, unit }
    : { page: total ? Math.min(clean, total) : clean, total, unit }
  // L'ancienne position : celle de l'entrée en base (l'objet reçu peut être incomplet)
  const previous = (await getDoc(entryRef(entry.uid, entry.workId))).data()?.progress as Progress | undefined
  await writeBatch(db).update(entryRef(entry.uid, entry.workId), { progress }).commit()
  await logReading(entry.uid, entry.workId, entry.title ?? '', previous, progress).catch(console.error)
}

// Possession et prêt
export async function setOwned(entry: UserBook, owned: boolean) {
  await writeBatch(db)
    .update(entryRef(entry.uid, entry.workId), owned ? { owned } : { owned, lentTo: null, lentAt: null })
    .commit()
}

export async function lendTo(entry: UserBook, friendUid: string | null) {
  await writeBatch(db)
    .update(entryRef(entry.uid, entry.workId), {
      lentTo: friendUid,
      lentAt: friendUid ? Timestamp.now() : null,
    })
    .commit()
}

// Les tags sont personnels : pas d'activité dans le fil
export async function setTags(entry: UserBook, tags: string[]) {
  const batch = writeBatch(db)
  batch.update(entryRef(entry.uid, entry.workId), { tags, updatedAt: Timestamp.now() })
  await batch.commit()
}

// Retire le livre et efface ses activités de statut, note et critique
export async function removeFromShelves(uid: string, workId: string) {
  const batch = writeBatch(db)
  batch.delete(entryRef(uid, workId))
  for (const kind of ['status', 'rating', 'review']) {
    batch.delete(activityRef(uid, `${workId}_${kind}`))
  }
  await batch.commit()
}

// Ajoute la clé titre + auteur aux entrées créées avant son introduction.
// Chacun ne peut modifier que ses entrées : chaque ami complète les siennes en ouvrant l'app.
// updatedAt n'est pas touché, pour ne pas changer l'ordre des étagères.
export async function backfillBookKeys(entries: UserBook[]) {
  const missing = entries.filter((e) => !e.bookKey)
  if (missing.length === 0) return
  const batch = writeBatch(db)
  missing.slice(0, 400).forEach((e) =>
    batch.update(entryRef(e.uid, e.workId), { bookKey: bookKeyOf(e.title, e.authors) }),
  )
  await batch.commit()
}
