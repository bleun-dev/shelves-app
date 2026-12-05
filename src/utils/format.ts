import type { Timestamp } from 'firebase/firestore'

// « 3 novembre 2026 »
export function formatDate(ts: Timestamp | null): string | null {
  return ts
    ? ts.toDate().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    : null
}

const relative = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' })

// « il y a 5 min », « hier », « il y a 3 jours »… puis la date au-delà d'un mois
export function timeAgo(ts: Timestamp): string {
  const seconds = (ts.toMillis() - Date.now()) / 1000
  const abs = Math.abs(seconds)
  if (abs < 60) return "à l'instant"
  if (abs < 3600) return relative.format(Math.round(seconds / 60), 'minute')
  if (abs < 86400) return relative.format(Math.round(seconds / 3600), 'hour')
  if (abs < 86400 * 7) return relative.format(Math.round(seconds / 86400), 'day')
  if (abs < 86400 * 30) return relative.format(Math.round(seconds / (86400 * 7)), 'week')
  return ts.toDate().toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Coupe un texte trop long pour un aperçu
export function snippet(text: string, max = 160): string {
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text
}

// L'année en cours, calculée une fois au chargement de l'app
export const CURRENT_YEAR = new Date().getFullYear()

// « novembre »
export function monthName(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString('fr-FR', { month: 'long' })
}
