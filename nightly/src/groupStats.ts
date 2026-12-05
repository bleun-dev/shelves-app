import { Timestamp } from 'firebase-admin/firestore'
import { bookKeyOf } from '../../src/books/combine.ts'
import { trendScores } from '../../src/books/ranking.ts'
import { db, writeAll } from './firebase.ts'

const DAY = 86_400_000

type Entry = {
  uid: string; workId: string; title: string; authors: string[]; coverUrl: string | null
  status: 'to_read' | 'reading' | 'read' | 'abandoned'; rating: number | null
  bookKey?: string; updatedAt: Timestamp
}

// 1. Statistiques du groupe par livre (toutes éditions regroupées par clé titre + auteur)
//    → bookStats/{workId} : note moyenne, nombre de lecteurs, en cours, à lire
// 2. « Chez vous en ce moment » → trends/group
export async function computeGroupStats() {
  const snapshot = await db.collection('userBooks').get()
  const entries = snapshot.docs.map((d) => d.data() as Entry)
  const keyOf = (e: Entry) => e.bookKey ?? bookKeyOf(e.title, e.authors ?? [])

  // ---- Statistiques par livre ----
  const groups = new Map<string, Entry[]>()
  for (const e of entries) groups.set(keyOf(e), [...(groups.get(keyOf(e)) ?? []), e])

  const now = Timestamp.now()
  const docs: { path: string; data: Record<string, unknown> }[] = []
  for (const group of groups.values()) {
    const ratings = group.map((e) => e.rating).filter((r): r is number => r !== null)
    const stats = {
      ratingAvg: ratings.length ? ratings.reduce((s, r) => s + r, 0) / ratings.length : null, // sur 10
      ratingCount: ratings.length,
      readers: group.filter((e) => e.status === 'read').length,
      reading: group.filter((e) => e.status === 'reading').length,
      toRead: group.filter((e) => e.status === 'to_read').length,
      updatedAt: now,
    }
    // Un document par édition du groupe : la fiche de chaque édition retrouve ses stats
    for (const workId of new Set(group.map((e) => e.workId))) docs.push({ path: `bookStats/${workId}`, data: stats })
  }

  // ---- Tendances du groupe sur 30 jours ----
  const since = Date.now() - 30 * DAY
  const recent = entries.filter((e) => e.updatedAt.toMillis() >= since)
  const scores = trendScores(
    recent.map((e) => ({ key: keyOf(e), status: e.status, rating: e.rating, updatedAtMs: e.updatedAt.toMillis() })),
    Date.now(),
  )
  const items = [...scores.entries()]
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([key]) => {
      const group = recent.filter((e) => keyOf(e) === key)
      const latest = group.reduce((a, b) => (b.updatedAt.toMillis() > a.updatedAt.toMillis() ? b : a))
      return {
        workId: latest.workId, title: latest.title, authors: latest.authors ?? [],
        coverUrl: latest.coverUrl ?? null, uids: [...new Set(group.map((e) => e.uid))],
      }
    })
  docs.push({ path: 'trends/group', data: { items, updatedAt: now } })

  await writeAll(docs)
  console.log(`✓ Statistiques : ${groups.size} livres, ${entries.length} entrées ; ${items.length} tendances du groupe`)
  return items
}
