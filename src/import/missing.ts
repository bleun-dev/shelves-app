import { useEffect, useState } from 'react'
import { doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { bookKeyOf } from '../books/combine'
import type { Status } from '../shelves/types'
import type { ImportRow } from './parse'

// Les livres qu'un import n'a pas su retrouver, gardés dans importMissing/{uid}
// pour pouvoir les rajouter à la main plus tard, depuis n'importe quel appareil.
export type MissingBook = { title: string; authors: string[]; status: Status }

const MAX = 1000
const ref = (uid: string) => doc(db, 'importMissing', uid)
const keyOfMissing = (b: MissingBook) => bookKeyOf(b.title, b.authors)

// Ajoute les introuvables d'un import à la liste existante (sans doublons)
export async function saveMissing(uid: string, rows: ImportRow[]) {
  if (rows.length === 0) return
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(uid))
    const items: MissingBook[] = snap.exists() ? (snap.data().items ?? []) : []
    const seen = new Set(items.map(keyOfMissing))
    for (const r of rows) {
      const item: MissingBook = { title: r.title.slice(0, 300), authors: r.authors.slice(0, 5), status: r.status }
      if (!seen.has(keyOfMissing(item))) {
        seen.add(keyOfMissing(item))
        items.push(item)
      }
    }
    tx.set(ref(uid), { uid, items: items.slice(-MAX), updatedAt: serverTimestamp() })
  })
}

// Retire un livre de la liste (« je ne le veux plus » ou retrouvé)
export async function removeMissing(uid: string, toRemove: MissingBook[]) {
  const keys = new Set(toRemove.map(keyOfMissing))
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(uid))
    if (!snap.exists()) return
    const items = (snap.data().items ?? []) as MissingBook[]
    tx.set(ref(uid), { uid, items: items.filter((i) => !keys.has(keyOfMissing(i))), updatedAt: serverTimestamp() })
  })
}

// Combien de livres restent à retrouver (pour le menu des paramètres)
export function useMissingCount(uid: string) {
  const [count, setCount] = useState(0)
  useEffect(() => onSnapshot(ref(uid),
    (snap) => setCount(snap.exists() ? (snap.data().items ?? []).length : 0),
    () => setCount(0)), [uid])
  return count
}

// La liste, sans les livres que tu as ajoutés entre-temps (même titre + auteur)
export function useMissing(uid: string, libraryKeys: Set<string>) {
  const [items, setItems] = useState<MissingBook[] | null>(null)
  useEffect(() => onSnapshot(ref(uid),
    (snap) => setItems(snap.exists() ? ((snap.data().items ?? []) as MissingBook[]) : []),
    () => setItems([])), [uid])
  if (!items) return { missing: [], found: [] }
  return {
    missing: items.filter((i) => !libraryKeys.has(keyOfMissing(i))),
    found: items.filter((i) => libraryKeys.has(keyOfMissing(i))),
  }
}
