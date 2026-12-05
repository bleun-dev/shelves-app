import {
  collection, deleteDoc, deleteField, doc, onSnapshot, query, Timestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../firebase'
import { activityRef, makeActivity } from '../activity/activities'
import type { BookSummary } from '../books'

export const MAX_MESSAGE = 500

export type Recommendation = {
  id: string
  fromUid: string
  toUid: string
  workId: string
  title: string
  authors: string[]
  coverUrl: string | null
  message: string | null
  createdAt: Timestamp
  readAt: Timestamp | null   // null = pas encore vue
  kind?: 'book' | 'loan'     // loan = « peux-tu me prêter ce livre ? »
  requestId?: string         // en réponse à une demande « Envie de… » (voir requests.ts)
  reaction?: string | null   // la réaction de la destinataire (❤️, 🙏…), visible par l'expéditrice
}

// Réagir à une reco reçue. La réaction apparaît aussi sur l'activité « a recommandé… » du fil.
export async function reactToRecommendation(rec: Recommendation, uid: string, emoji: string | null) {
  await updateDoc(doc(db, 'recommendations', rec.id), { reaction: emoji })
  if (rec.kind !== 'loan') {
    await updateDoc(doc(db, 'activities', `${rec.fromUid}_rec_${rec.id}`), { [`reactions.${uid}`]: emoji ?? deleteField() })
      .catch(() => {}) // l'activité a pu être supprimée
  }
}

// Les recos que tu as envoyées (pour voir qui les a vues et comment elles ont réagi)
export function useSent(uid: string) {
  const [items, setItems] = useState<Recommendation[]>([])
  useEffect(() => onSnapshot(
    query(collection(db, 'recommendations'), where('fromUid', '==', uid)),
    (snap) => setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Recommendation)
      .filter((r) => r.kind !== 'loan')
      .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis())),
    (error) => console.error('Lecture des recos envoyées refusée :', error),
  ), [uid])
  return items
}

// Envoie une recommandation à un ou plusieurs amis, avec une activité par destinataire
// kind 'loan' : une demande d'emprunt, envoyée dans la même boîte « Pour toi »
// mais sans activité dans le fil (c'est entre vous deux).
export async function recommend(
  fromUid: string, book: BookSummary, toUids: string[], message: string, kind: 'book' | 'loan' = 'book',
  requestId?: string,
) {
  const now = Timestamp.now()
  const text = message.trim() || null
  const batch = writeBatch(db)
  for (const toUid of toUids) {
    const ref = doc(collection(db, 'recommendations'))
    batch.set(ref, {
      fromUid, toUid,
      workId: book.workId, title: book.title, authors: book.authors, coverUrl: book.coverUrl,
      message: text, createdAt: now, readAt: null, kind,
      ...(requestId ? { requestId } : {}),
    })
    if (kind === 'book') {
      batch.set(
        activityRef(fromUid, `rec_${ref.id}`),
        makeActivity(fromUid, 'recommendation', book, now, { text, targetUid: toUid }),
      )
    }
  }
  await batch.commit()
}

export async function markAsRead(ids: string[]) {
  if (ids.length === 0) return
  const now = Timestamp.now()
  const batch = writeBatch(db)
  ids.forEach((id) => batch.update(doc(db, 'recommendations', id), { readAt: now }))
  await batch.commit()
}

export function deleteRecommendation(id: string) {
  return deleteDoc(doc(db, 'recommendations', id))
}

// Les recommandations reçues, les plus récentes d'abord.
// On trie dans le navigateur plutôt qu'avec orderBy : where + orderBy sur deux champs
// différents demanderait de créer un index composite dans Firestore.
export function useInbox(uid: string) {
  const [state, setState] = useState<{ uid: string; items: Recommendation[] } | null>(null)

  useEffect(() => {
    const q = query(collection(db, 'recommendations'), where('toUid', '==', uid))
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }) as Recommendation)
          .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis())
        setState({ uid, items })
      },
      (error) => console.error('Lecture des recommandations refusée :', error),
    )
  }, [uid])

  const loading = state?.uid !== uid
  return { items: loading ? [] : state.items, loading }
}
