import {
  addDoc, collection, deleteDoc, deleteField, doc, limit, onSnapshot, orderBy, query, Timestamp, updateDoc,
} from 'firebase/firestore'
import { db } from '../firebase'

// Les posts du fil « Activité » : un petit mot, éventuellement un livre joint et un sondage
// (« Je commence lequel ? », « Quelle est votre lecture du moment ? »).
// Réactions et votes sont rangés dans le post lui-même ({ uid: emoji }, { uid: option }) ;
// les réponses dans une sous-collection posts/{id}/replies.

export type BookRef = { workId: string; title: string; coverUrl: string | null }
export type PollOption = { id: string; label: string; workId?: string; coverUrl?: string | null }

export type Post = {
  id: string
  uid: string
  text: string
  book: BookRef | null
  poll: PollOption[] | null
  votes: Record<string, string>
  reactions: Record<string, string>
  replyCount: number
  createdAt: Timestamp
}

export type Reply = { id: string; uid: string; text: string; createdAt: Timestamp }

export const MAX_POST = 1000
export const MAX_REPLY = 500
export const MAX_OPTIONS = 4

export const POST_PROMPTS = [
  'Quelle est votre lecture du moment ?',
  'Je commence quoi ensuite ?',
  'Un livre qui vous a fait pleurer ?',
  'Votre coup de cœur de l’année ?',
]

export function createPost(uid: string, text: string, book: BookRef | null, poll: PollOption[] | null) {
  return addDoc(collection(db, 'posts'), {
    uid, text: text.trim(), book, poll: poll && poll.length >= 2 ? poll.slice(0, MAX_OPTIONS) : null,
    votes: {}, reactions: {}, replyCount: 0, createdAt: Timestamp.now(),
  })
}

export const deletePost = (id: string) => deleteDoc(doc(db, 'posts', id))

// Voter (ou retirer son vote en touchant la même option)
export const vote = (postId: string, uid: string, optionId: string | null) =>
  updateDoc(doc(db, 'posts', postId), { [`votes.${uid}`]: optionId ?? deleteField() })

export const reactToPost = (postId: string, uid: string, emoji: string | null) =>
  updateDoc(doc(db, 'posts', postId), { [`reactions.${uid}`]: emoji ?? deleteField() })

export function subscribeToPosts(callback: (posts: Post[]) => void) {
  return onSnapshot(
    query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(30)),
    (snap) => callback(snap.docs.map((d) => ({ id: d.id, replyCount: 0, ...d.data() }) as Post)),
    (error) => console.error('Lecture des posts refusée :', error),
  )
}

export function subscribeToReplies(postId: string, callback: (replies: Reply[]) => void) {
  return onSnapshot(
    query(collection(db, 'posts', postId, 'replies'), orderBy('createdAt', 'asc')),
    (snap) => callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Reply)),
  )
}

export async function addReply(post: Post, uid: string, text: string) {
  await addDoc(collection(db, 'posts', post.id, 'replies'), { uid, text: text.trim(), createdAt: Timestamp.now() })
  await updateDoc(doc(db, 'posts', post.id), { replyCount: (post.replyCount ?? 0) + 1 }).catch(() => {})
}

export async function deleteReply(post: Post, id: string) {
  await deleteDoc(doc(db, 'posts', post.id, 'replies', id))
  await updateDoc(doc(db, 'posts', post.id), { replyCount: Math.max(0, (post.replyCount ?? 1) - 1) }).catch(() => {})
}
