import { collection, doc, onSnapshot, query, runTransaction, Timestamp, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../firebase'
import type { Progress } from './types'

// Le journal de lecture : une entrée par livre et par jour (« mercredi, Babel : p. 120 → 220 »).
// Il sert à la flamme (jours de lecture d'affilée) et à l'historique sur la fiche d'un livre.
// Document readingSessions/{uid}_{workId}_{jour}, écrit à chaque mise à jour de la page.

export type ReadingSession = {
  uid: string
  workId: string
  title: string
  day: string                    // « 2026-11-27 », jour local
  fromPage: number               // où on en était en commençant la journée
  toPage: number                 // où on en est à la fin
  read: number                   // pages lues ce jour-là (ou points de %)
  unit: 'pages' | 'percent'
  finished: boolean              // le livre a été fini ce jour-là
  updatedAt: Timestamp
}

const pad = (n: number) => String(n).padStart(2, '0')
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const dayBefore = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d - 1))
}

// Note la lecture du jour pour un livre. Plusieurs mises à jour dans la même journée
// s'additionnent : on garde la page du matin et on avance la page du soir.
export async function logReading(
  uid: string, workId: string, title: string, previous: Progress | null | undefined, next: Progress, finished = false,
) {
  const unit = next.unit ?? 'pages'
  // Changement d'unité (pages ↔ %) : on ne peut pas comparer, la journée repart de la nouvelle valeur
  const prevPage = (previous?.unit ?? 'pages') === unit ? previous?.page ?? 0 : next.page
  const ref = doc(db, 'readingSessions', `${uid}_${workId}_${dayKey()}`)
  await runTransaction(db, async (tx) => {
    const existing = (await tx.get(ref)).data() as ReadingSession | undefined
    const fromPage = existing && existing.unit === unit ? Math.min(existing.fromPage, prevPage) : prevPage
    tx.set(ref, {
      uid, workId, title, day: dayKey(), unit, fromPage, toPage: next.page,
      read: Math.max(0, next.page - fromPage),
      finished: finished || existing?.finished === true,
      updatedAt: Timestamp.now(),
    } satisfies ReadingSession)
  })
}

// Le journal d'une personne (pour la flamme, son profil, et l'historique de ses livres)
export function useReadingSessions(uid: string) {
  const [sessions, setSessions] = useState<ReadingSession[]>([])
  useEffect(() => onSnapshot(
    query(collection(db, 'readingSessions'), where('uid', '==', uid)),
    (snap) => setSessions(snap.docs.map((d) => d.data() as ReadingSession)),
    (error) => console.error('Journal de lecture illisible :', error),
  ), [uid])
  return sessions
}

// Un jour compte s'il y a eu de la lecture (des pages lues ou un livre fini)
export const counts = (s: ReadingSession) => s.read > 0 || s.finished

// La flamme : le nombre de jours de lecture d'affilée. Elle reste allumée jusqu'à la fin
// de la journée suivante (si tu as lu hier mais pas encore aujourd'hui, elle tient encore).
export function streakOf(sessions: ReadingSession[], today = dayKey()) {
  const days = new Set(sessions.filter(counts).map((s) => s.day))
  const readToday = days.has(today)
  let day = readToday ? today : dayBefore(today)
  let length = 0
  while (days.has(day)) {
    length++
    day = dayBefore(day)
  }
  return { length, readToday }
}
