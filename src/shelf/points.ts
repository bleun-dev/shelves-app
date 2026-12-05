import { useEffect, useState } from 'react'
import { DECORATIONS } from './decorations'
import { paidStyle } from './styles'
import { subscribeToUserQuotes } from '../social/quotes'
import type { UserBook } from '../shelves/types'

// Les marque-pages, la monnaie de l'étagère. Ils ne sont pas stockés : on les recalcule
// à partir de ce que tu as fait, puis on retire ce que tu as dépensé.
export const EARN = { bookRead: 10, review: 3, quote: 2, importedRead: 2 }

export function earnedPoints(entries: UserBook[], quoteCount: number): number {
  // Un livre importé (Goodreads, Babelio) rapporte un peu, pas autant qu'une lecture faite ici :
  // sinon importer 300 livres viderait la boutique d'un coup
  const read = entries.filter((e) => e.status === 'read' && !e.imported).length
  const importedRead = entries.filter((e) => e.status === 'read' && e.imported).length
  const reviews = entries.filter((e) => e.review && !e.imported).length
  return read * EARN.bookRead + importedRead * EARN.importedRead + reviews * EARN.review + quoteCount * EARN.quote
}

export function spentPoints(owned: { id: string }[]): number {
  // Les styles d'étagère achetés sont rangés avec les décorations (« style:briques »…)
  return owned.reduce((sum, o) => sum + (DECORATIONS.find((d) => d.id === o.id)?.price ?? paidStyle(o.id)?.price ?? 0), 0)
}

// Le solde de marque-pages, à jour en temps réel (les citations rapportent aussi)
export function useBookmarkBalance(uid: string, entries: UserBook[], owned: { id: string }[]) {
  const [quoteCount, setQuoteCount] = useState(0)
  useEffect(() => subscribeToUserQuotes(uid, (quotes) => setQuoteCount(quotes.length)), [uid])
  return earnedPoints(entries, quoteCount) - spentPoints(owned)
}

// Les décorations qui viennent d'être débloquées en passant de `before` à `after` livres lus
export function newlyUnlocked(before: number, after: number) {
  return DECORATIONS.filter((d) => d.unlockAt > before && d.unlockAt <= after)
}
