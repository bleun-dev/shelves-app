import { useEffect, useState } from 'react'
import { doc, onSnapshot, type Timestamp } from 'firebase/firestore'
import { db } from '../firebase'
import type { BookSummary } from '../books'

// Les résultats du calcul de nuit (dossier nightly/), rangés dans Firestore :
//   trends/group     « Chez vous en ce moment »
//   trends/hardcover tendances chez les lecteurs de Hardcover (lecteurs gagnés en 7 jours)
//   trends/genre-{id} populaires et mieux notés de chaque genre (Hardcover)
// L'app les lit tout prêts : rien à calculer dans le navigateur.

export type GroupTrendDoc = {
  updatedAt: Timestamp
  items: (Pick<BookSummary, 'workId' | 'title' | 'authors' | 'coverUrl'> & { uids: string[] })[]
}

export type HardcoverTrendDoc = {
  updatedAt: Timestamp
  warmup: boolean        // moins de 3 jours d'historique : classé par nombre de lecteurs
  historyDays: number
  items: {
    workId: string | null; title: string; originalTitle: string | null; authors: string[]
    coverUrl: string | null; year: number | null; readers: number; growth: number
    rating: number | null; genres: string[]; hasFrench: boolean
  }[]
}

// trends/genre-{id} : « Populaires » et « Mieux notés » d'un genre, d'après Hardcover
export type GenreListItem = {
  workId: string; title: string; originalTitle: string | null; authors: string[]
  coverUrl: string | null; year: number | null; readers: number
  rating: number | null; ratingsCount: number | null; genres: string[]; hasFrench: boolean
}
export type GenreListsDoc = { updatedAt: Timestamp; popular: GenreListItem[]; rated: GenreListItem[] }

// Le document trends/{id}, en temps réel. `missing` : le calcul de nuit n'a pas encore tourné.
export function useTrendDoc<T>(id: 'group' | 'hardcover' | `genre-${string}`) {
  const [state, setState] = useState<{ id: string; data: T | null } | null>(null)
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'trends', id),
        (snap) => setState({ id, data: snap.exists() ? (snap.data() as T) : null }),
        (error) => {
          console.warn(`Tendances « ${id} » illisibles :`, error)
          setState({ id, data: null })
        },
      ),
    [id],
  )
  const loading = state?.id !== id
  return { loading, data: loading ? null : state.data, missing: !loading && !state?.data }
}

// Un résultat de plus de 2 jours veut dire que le calcul de nuit ne tourne plus
export function isFresh(updatedAt: Timestamp | undefined, nowMs: number) {
  return !!updatedAt && nowMs - updatedAt.toMillis() < 2 * 86_400_000
}

// Garde les éléments du genre choisi s'il y en a assez ; sinon tout, en le signalant
export function byGenre<T extends { genres: string[] }>(items: T[], genreId: string, min = 3) {
  const inGenre = items.filter((i) => i.genres.includes(genreId))
  return inGenre.length >= min ? { items: inGenre, allGenres: false } : { items, allGenres: true }
}
