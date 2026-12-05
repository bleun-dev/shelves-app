import { useSyncExternalStore } from 'react'
import { arrayRemove, arrayUnion, collection, onSnapshot, updateDoc, doc, type DocumentData, deleteField } from 'firebase/firestore'
import { db } from '../firebase'
import { DEFAULT_SHELF, type ShelfSettings } from '../shelf/styles'

export type Favorite = { workId: string; title: string; coverUrl: string | null }

// Une décoration achetée ; `placed` = posée sur l'étagère (sinon rangée dans le placard)
export type OwnedDecoration = {
  id: string
  placed: boolean
  variant?: string        // couleur / variante choisie (voir decorations.tsx)
  emoji?: string          // cadre : l'emoji affiché
  quote?: string          // cadre : une de tes citations (remplace l'emoji)
  bookId?: string         // vitrine : le livre mis en avant (workId d'une de tes entrées)
}

export type UserProfile = {
  uid: string
  name: string
  avatarId: string
  bio: string
  favorites: Favorite[]
  decorations: OwnedDecoration[]
  dismissed: string[]   // clés titre + auteur des suggestions refusées (« Pas pour moi »)
  shelf: ShelfSettings  // l'apparence de son étagère (bois, fond, rangement…)
  language: ReadingLanguage // « Je lis en… » : filtre seulement la découverte (tendances, classements)
  tutorialSeen: boolean     // le mini-tuto de la première connexion a été vu
  goals: Record<string, number> // objectif de lecture par année : { "2026": 30 }
  favoriteGenres: string[]  // genres préférés (identifiants de GENRES), 5 au plus
  moodGenres: string[]      // « En ce moment, j'ai envie de… » (identifiants de GENRES), 3 au plus
}

// fr = livres disponibles en français ; en = en anglais ; both = les deux
export type ReadingLanguage = 'fr' | 'en' | 'both'

function toProfile(uid: string, data: DocumentData): UserProfile {
  return {
    uid,
    name: data.name ?? 'Anonyme',
    avatarId: data.avatarId ?? 'fox',
    bio: data.bio ?? '',
    favorites: data.favorites ?? [],
    decorations: data.decorations ?? [],
    dismissed: data.dismissed ?? [],
    shelf: { ...DEFAULT_SHELF, ...(data.shelf ?? {}) },
    // readsEnglish : l'ancien réglage (« Français et anglais »), avant le choix à trois options
    tutorialSeen: data.tutorialSeen === true,
    goals: data.goals ?? {},
    favoriteGenres: data.favoriteGenres ?? [],
    moodGenres: data.moodGenres ?? [],
    language: (['fr', 'en', 'both'] as const).includes(data.language) ? data.language : data.readsEnglish === true ? 'both' : 'fr',
  }
}

// ---- Un petit "store" partagé par toute l'app ----
// Le groupe est petit : on écoute TOUS les profils en temps réel avec un seul abonnement,
// partagé par tous les composants. Quand tu changes ton avatar, il change partout.
//
// useSyncExternalStore est le hook React prévu pour lire une source de données externe :
// il appelle `subscribe` au premier composant qui l'utilise et le désabonnement au dernier.
let users = new Map<string, UserProfile>()
const listeners = new Set<() => void>()
let stopFirestore: (() => void) | null = null

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!stopFirestore) {
    stopFirestore = onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        users = new Map(snapshot.docs.map((d) => [d.id, toProfile(d.id, d.data())]))
        listeners.forEach((l) => l())
      },
      (error) => console.error('Lecture des profils refusée :', error),
    )
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      stopFirestore?.()
      stopFirestore = null
    }
  }
}

// Renvoie une Map uid → profil (vide le temps du premier chargement)
export function useUsers(): Map<string, UserProfile> {
  return useSyncExternalStore(subscribe, () => users)
}

export async function updateProfile(
  uid: string,
  changes: Pick<UserProfile, 'name' | 'avatarId' | 'bio' | 'favorites' | 'favoriteGenres'>,
) {
  await updateDoc(doc(db, 'users', uid), changes)
}

export async function updateDecorations(uid: string, decorations: OwnedDecoration[]) {
  await updateDoc(doc(db, 'users', uid), { decorations })
}

// Poser une décoration : sa place et son état « posée » changent ensemble
export async function updateShelfAndDecorations(uid: string, shelf: ShelfSettings, decorations: OwnedDecoration[]) {
  await updateDoc(doc(db, 'users', uid), { shelf, decorations })
}

// Objectif de lecture d'une année (null = le retirer)
export async function setGoal(uid: string, year: number, count: number | null) {
  await updateDoc(doc(db, 'users', uid), { [`goals.${year}`]: count ?? deleteField() })
}

// L'envie du moment (liste vide = plus d'envie particulière)
export const MAX_MOOD_GENRES = 3
export async function setMoodGenres(uid: string, genres: string[]) {
  await updateDoc(doc(db, 'users', uid), { moodGenres: genres.slice(0, MAX_MOOD_GENRES) })
}

export async function setLanguage(uid: string, language: ReadingLanguage) {
  await updateDoc(doc(db, 'users', uid), { language })
}

// « Pas pour moi » : la suggestion ne revient plus (on garde la clé titre + auteur,
// pour que les autres éditions du même livre disparaissent aussi)
export async function dismissBook(uid: string, key: string) {
  await updateDoc(doc(db, 'users', uid), { dismissed: arrayUnion(key) })
}

export async function undismissBook(uid: string, key: string) {
  await updateDoc(doc(db, 'users', uid), { dismissed: arrayRemove(key) })
}
