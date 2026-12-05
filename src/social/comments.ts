import {
  collection, doc, onSnapshot, orderBy, query, Timestamp, writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase'
import { activityRef, makeActivity } from '../activity/activities'
import { userBookId } from '../shelves/userBooks'
import type { UserBook } from '../shelves/types'

export const MAX_COMMENT = 1000

export type Comment = {
  id: string
  authorUid: string
  text: string
  spoiler?: boolean
  createdAt: Timestamp
}

// Les commentaires sont une sous-collection de l'entrée commentée :
// userBooks/{uid_workId}/comments/{id}
function commentsCollection(ownerUid: string, workId: string) {
  return collection(db, 'userBooks', userBookId(ownerUid, workId), 'comments')
}

export function subscribeToComments(
  ownerUid: string, workId: string, callback: (comments: Comment[]) => void,
) {
  return onSnapshot(
    query(commentsCollection(ownerUid, workId), orderBy('createdAt')),
    (snapshot) => callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Comment)),
    (error) => console.error('Lecture des commentaires refusée :', error),
  )
}

export async function addComment(authorUid: string, entry: UserBook, text: string, spoiler = false) {
  const now = Timestamp.now()
  // doc() sans ID génère un ID aléatoire tout de suite : on le réutilise pour l'activité
  const ref = doc(commentsCollection(entry.uid, entry.workId))
  const batch = writeBatch(db)
  batch.set(ref, { authorUid, text: text.trim(), spoiler, createdAt: now })
  batch.set(
    activityRef(authorUid, `comment_${ref.id}`),
    makeActivity(authorUid, 'comment', entry, now, { text, targetUid: entry.uid, spoiler }),
  )
  await batch.commit()
}

export async function deleteComment(authorUid: string, entry: UserBook, commentId: string) {
  const batch = writeBatch(db)
  batch.delete(doc(commentsCollection(entry.uid, entry.workId), commentId))
  batch.delete(activityRef(authorUid, `comment_${commentId}`))
  await batch.commit()
}
