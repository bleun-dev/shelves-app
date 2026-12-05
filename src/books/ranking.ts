// Les calculs de classement, sans rien lire ni écrire : de simples fonctions,
// faciles à tester (voir les exemples dans les commentaires).

// ---- Moyenne bayésienne ----
// Un livre noté 5★ par 1 personne ne doit pas passer devant un 4,6★ noté par 3 000 personnes.
// On fait comme si chaque livre avait déjà reçu `weight` notes égales à la moyenne générale
// (`prior`), puis on ajoute ses vraies notes. Peu de notes → reste proche de la moyenne ;
// beaucoup de notes → sa vraie moyenne l'emporte.
//   bayesian(5, 1, 3.9, 25)    ≈ 3,94
//   bayesian(4.6, 3000, 3.9, 25) ≈ 4,59
export function bayesian(average: number, count: number, prior: number, weight: number): number {
  return (prior * weight + average * count) / (weight + count)
}

// Re-classe des livres Open Library selon leur note bayésienne.
// On écarte ceux qui ont moins de `minCount` notes : trop peu d'avis pour conclure.
export function rankByRating<T extends { ratingAvg?: number | null; ratingCount?: number | null }>(
  books: T[], prior = 3.9, weight = 25, minCount = 5,
): (T & { score: number })[] {
  return books
    .filter((b) => b.ratingAvg && (b.ratingCount ?? 0) >= minCount)
    .map((b) => ({ ...b, score: bayesian(b.ratingAvg ?? 0, b.ratingCount ?? 0, prior, weight) }))
    .sort((a, b) => b.score - a.score)
}

// ---- Tendances du groupe ----
// Chaque action récente sur un livre compte, d'autant plus qu'elle est récente :
// le poids est divisé par 2 tous les `halfLifeDays` jours.
export const TREND_POINTS = { to_read: 1, reading: 2, read: 3, abandoned: 0, rated: 2 }

export type TrendInput = {
  key: string
  status: 'to_read' | 'reading' | 'read' | 'abandoned'
  rating: number | null
  updatedAtMs: number
}

export function trendScores(items: TrendInput[], nowMs: number, halfLifeDays = 10): Map<string, number> {
  const scores = new Map<string, number>()
  for (const it of items) {
    const ageDays = Math.max(0, (nowMs - it.updatedAtMs) / 86_400_000)
    const decay = Math.pow(0.5, ageDays / halfLifeDays)
    const points = TREND_POINTS[it.status] + ((it.rating ?? 0) >= 8 ? TREND_POINTS.rated : 0)
    scores.set(it.key, (scores.get(it.key) ?? 0) + points * decay)
  }
  return scores
}

// ---- Ressemblance des goûts entre deux lecteurs ----
// Sur les livres que les deux ont notés : 1 si les notes sont identiques, 0 si opposées
// (écart de 9 demi-étoiles). Renvoie null s'il y a moins de `minCommon` livres en commun.
//   similarity([[8, 9], [4, 4]]) = 1 - (1 + 0) / 2 / 9 ≈ 0,94
export function similarity(pairs: [number, number][], minCommon = 2): number | null {
  if (pairs.length < minCommon) return null
  const meanGap = pairs.reduce((sum, [a, b]) => sum + Math.abs(a - b), 0) / pairs.length
  return 1 - meanGap / 9
}

// ---- « Plus comme ça » ----
// Les sujets Open Library trop vagues pour rapprocher deux livres
const GENERIC = /^(fiction|roman|novel|fiction in english|english fiction|french fiction|literature|large type books|open library staff picks|accessible book|protected daisy|in library|lending library|nyt:|new york times|reading level|juvenile literature|general)/i

// Les sujets les plus « parlants » d'un livre, pour chercher des livres proches
export function specificSubjects(subjects: string[], max = 2): string[] {
  return subjects
    .map((s) => s.trim())
    .filter((s) => s.length > 3 && s.length < 40 && !GENERIC.test(s) && !s.includes(':'))
    .slice(0, max)
}
