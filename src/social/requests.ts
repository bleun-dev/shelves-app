import {
  addDoc, arrayUnion, collection, doc, onSnapshot, query, Timestamp, updateDoc, where,
} from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../firebase'

// « Envie de… » : une demande de recommandation au groupe, selon son humeur du moment.
// Les amies y répondent en envoyant un livre : la réponse est une recommandation
// ordinaire (elle arrive dans « Pour toi »), qui garde le numéro de la demande.

export const MOODS = [
  { id: 'cosy', emoji: '🧸', label: 'Cocooning' },
  { id: 'feelgood', emoji: '☀️', label: 'Feel-good' },
  { id: 'cry', emoji: '😭', label: 'Pleurer un bon coup' },
  { id: 'laugh', emoji: '😂', label: 'Rire' },
  { id: 'romance', emoji: '💘', label: 'Romance' },
  { id: 'romantasy', emoji: '🧚', label: 'Romantasy' },
  { id: 'darkromance', emoji: '🖤', label: 'Dark romance' },
  { id: 'escape', emoji: '🐉', label: 'M’évader' },
  { id: 'thrill', emoji: '🔪', label: 'Frissonner' },
  { id: 'dark', emoji: '🌑', label: 'Sombre' },
  { id: 'think', emoji: '🧠', label: 'Réfléchir' },
  { id: 'travel', emoji: '✈️', label: 'Voyager' },
  { id: 'short', emoji: '⚡', label: 'Court et prenant' },
  { id: 'big', emoji: '📚', label: 'Un bon pavé' },
] as const
export const MAX_MOODS = 3
export const MAX_REQUEST_TEXT = 200
// Une demande disparaît d'elle-même au bout d'un mois
const MAX_AGE_DAYS = 30

export type ReadingRequest = {
  id: string
  uid: string
  moods: string[]
  text: string | null
  createdAt: Timestamp
  open: boolean
  answeredBy: string[]   // les amies qui ont déjà proposé un livre
  answers?: RequestAnswer[] // les livres proposés, visibles par tout le groupe
}

export type RequestAnswer = {
  uid: string
  workId: string
  title: string
  authors: string[]
  coverUrl: string | null
  message: string | null
  at: number
}

export const moodLabel = (id: string) => {
  const m = MOODS.find((x) => x.id === id)
  return m ? `${m.emoji} ${m.label}` : id
}

export function createRequest(uid: string, moods: string[], text: string) {
  return addDoc(collection(db, 'requests'), {
    uid, moods: moods.slice(0, MAX_MOODS), text: text.trim() || null,
    createdAt: Timestamp.now(), open: true, answeredBy: [],
  })
}

export function closeRequest(id: string) {
  return updateDoc(doc(db, 'requests', id), { open: false })
}

// Proposer un livre : il s'ajoute sous la demande, visible par tout le groupe
export function answerRequest(id: string, answer: RequestAnswer) {
  return updateDoc(doc(db, 'requests', id), { answeredBy: arrayUnion(answer.uid), answers: arrayUnion(answer) })
}

// Les demandes encore ouvertes du groupe (filtre simple : pas d'index composite à créer)
export function useOpenRequests() {
  const [requests, setRequests] = useState<ReadingRequest[] | null>(null)
  useEffect(() => onSnapshot(query(collection(db, 'requests'), where('open', '==', true)), (snap) => {
    const limit = Date.now() - MAX_AGE_DAYS * 86_400_000
    setRequests(
      snap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as ReadingRequest)
        .filter((r) => r.createdAt && r.createdAt.toMillis() > limit)
        .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis()),
    )
  }), [])
  return requests
}
