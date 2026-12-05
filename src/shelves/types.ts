import type { Timestamp } from 'firebase/firestore'
import { bookKeyOf } from '../books/combine'

export const STATUSES = ['to_read', 'reading', 'read', 'abandoned'] as const
export type Status = (typeof STATUSES)[number]

export const STATUS_LABELS: Record<Status, string> = {
  to_read: 'À lire',
  reading: 'En cours',
  read: 'Lu',
  abandoned: 'Abandonné',
}

// Un document de la collection userBooks : une personne × un livre
export type UserBook = {
  uid: string
  workId: string
  status: Status
  rating: number | null      // de 1 à 10 (= demi-étoiles), null si pas noté
  review: string | null
  tags: string[]             // tes collections personnelles (« Été 2027 », « Club lecture »…)
  bookKey?: string           // titre + auteur normalisés : regroupe les éditions d'un même livre
  genre?: string | null      // genre principal (id de GENRES) : décide de la plante du jardin
  reviewSpoiler?: boolean    // la critique dévoile l'intrigue : floutée jusqu'au clic
  reviewedAt?: Timestamp | null // première publication de la critique
  progress?: Progress | null // où tu en es (livre en cours)
  owned?: boolean            // tu as ce livre (papier) : tu peux le prêter
  lentTo?: string | null     // uid de l'ami à qui tu l'as prêté
  lentAt?: Timestamp | null
  reactions?: Record<string, string> // uid → emoji, réactions à ta critique
  imported?: boolean         // venu d'un import Goodreads / Babelio (rapporte moins de marque-pages)
  startedAt: Timestamp | null
  finishedAt: Timestamp | null
  shelvedAt?: Timestamp | null // arrivée sur l'étagère actuelle (tri « Ajout récent »)
  updatedAt: Timestamp
  // Copiés depuis le livre pour afficher les étagères sans relire books/
  title: string
  authors: string[]
  coverUrl: string | null
}

// Où on en est dans un livre. En mode « percent » (liseuse…), page = le pourcentage et total = 100.
export type Progress = { page: number; total: number | null; unit?: 'pages' | 'percent' }

export const isPercent = (p: Progress | null | undefined) => p?.unit === 'percent'

// « p. 120 / 400 », « p. 120 » ou « 45 % »
export function progressText(p: Progress | null | undefined): string {
  if (!p) return ''
  if (isPercent(p)) return `${p.page} %`
  return p.total ? `p. ${p.page} / ${p.total}` : `p. ${p.page}`
}

export const MAX_TAGS = 10
export const MAX_TAG_LENGTH = 30

// Affiche une note stockée sur 10 en étoiles : 9 → "4,5"
export function formatRating(rating: number): string {
  return (rating / 2).toLocaleString('fr-FR')
}

// La clé d'une entrée : celle enregistrée, ou recalculée pour les anciennes entrées
export function keyOf(entry: Pick<UserBook, 'bookKey' | 'title' | 'authors'>): string {
  return entry.bookKey ?? bookKeyOf(entry.title, entry.authors)
}

// Pourcentage lu (null si on ne connaît pas le nombre total de pages)
export function percentOf(progress: Progress | null | undefined): number | null {
  if (!progress?.total) return null
  return Math.min(100, Math.round((progress.page / progress.total) * 100))
}
