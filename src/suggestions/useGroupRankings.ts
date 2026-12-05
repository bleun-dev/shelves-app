import { useEffect, useState } from 'react'
import { Timestamp } from 'firebase/firestore'
import type { BookSummary } from '../books'
import { bayesian, trendScores } from '../books/ranking'
import { subscribeToRated, subscribeToRecentEntries } from '../shelves/userBooks'
import { formatRating, keyOf, type UserBook } from '../shelves/types'
import { isFresh, useTrendDoc, type GroupTrendDoc } from '../trends/useTrends'

const DAY = 86_400_000

function toSummary(e: UserBook): BookSummary {
  return { workId: e.workId, title: e.title, authors: e.authors, coverUrl: e.coverUrl, year: null }
}

// ---- « Chez vous en ce moment » ----
// Les livres sur lesquels ton groupe a été actif ces 30 derniers jours
// (ajoutés, commencés, finis, bien notés), les actions récentes comptant davantage.
export function useGroupTrends(limit = 10) {
  const [since] = useState(() => Timestamp.fromMillis(Date.now() - 30 * DAY))
  // Le calcul de nuit a déjà fait le travail ? On lit son résultat. Sinon (pas encore
  // installé, ou en panne depuis plus de 2 jours), on calcule ici comme avant.
  const nightly = useTrendDoc<GroupTrendDoc>('group')
  const useNightly = isFresh(nightly.data?.updatedAt, since.toMillis() + 30 * DAY)
  const [recent, setRecent] = useState<UserBook[]>([])
  useEffect(() => {
    if (nightly.loading || useNightly) return
    return subscribeToRecentEntries(since, setRecent)
  }, [since, nightly.loading, useNightly])

  if (useNightly && nightly.data) {
    return nightly.data.items.slice(0, limit).map(({ uids, ...book }) => ({ book: { ...book, year: null }, uids }))
  }

  const scores = trendScores(
    recent.map((e) => ({ key: keyOf(e), status: e.status, rating: e.rating, updatedAtMs: e.updatedAt.toMillis() })),
    since.toMillis() + 30 * DAY,
  )
  // Pour chaque livre : l'entrée la plus récente (pour sa couverture) et qui l'a touché
  const byKey = new Map<string, { entry: UserBook; uids: Set<string> }>()
  for (const e of recent) {
    const k = keyOf(e)
    const cur = byKey.get(k)
    if (!cur) byKey.set(k, { entry: e, uids: new Set([e.uid]) })
    else {
      cur.uids.add(e.uid)
      if (e.updatedAt.toMillis() > cur.entry.updatedAt.toMillis()) cur.entry = e
    }
  }
  return [...scores.entries()]
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([k]) => ({ book: toSummary(byKey.get(k)!.entry), uids: [...byKey.get(k)!.uids] }))
}

// ---- Toutes les notes du groupe (partagées par plusieurs calculs) ----
export function useAllRatings() {
  const [rated, setRated] = useState<UserBook[]>([])
  useEffect(() => subscribeToRated(setRated), [])
  return rated
}

// ---- « Les mieux notés par vous » ----
// Moyenne bayésienne sur les notes du groupe : un livre noté par 3 amis passe devant
// un livre noté une seule fois, à moyenne égale. La référence est la moyenne du groupe.
export function groupTopRated(rated: UserBook[], limit = 10) {
  if (rated.length === 0) return []
  const groupMean = rated.reduce((s, e) => s + (e.rating ?? 0), 0) / rated.length
  const byKey = new Map<string, { entry: UserBook; ratings: number[] }>()
  for (const e of rated) {
    const k = keyOf(e)
    const cur = byKey.get(k) ?? { entry: e, ratings: [] }
    cur.ratings.push(e.rating ?? 0)
    byKey.set(k, cur)
  }
  return [...byKey.values()]
    .map(({ entry, ratings }) => {
      const avg = ratings.reduce((s, r) => s + r, 0) / ratings.length
      return { book: toSummary(entry), avg, count: ratings.length, score: bayesian(avg, ratings.length, groupMean, 2) }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => ({ ...x, caption: `${formatRating(Math.round(x.avg))}★ · ${x.count} avis` }))
}
