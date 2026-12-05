import {
  collection, doc, limit, onSnapshot, orderBy, query, type Timestamp,
} from 'firebase/firestore'
import { db } from '../firebase'
import { snippet } from '../utils/format'
import type { Activity, ActivityType } from './types'

// Tous les IDs d'activité commencent par l'uid de son auteur : les règles de sécurité
// n'ont qu'à vérifier ce préfixe pour savoir à qui elle appartient.
//
// Pour statut / note / critique, l'ID est fixe ("uid_workId_rating") : chaque changement
// REMPLACE l'activité précédente. Si tu cliques 5 fois sur les étoiles, le fil n'affiche
// qu'une ligne, avec ta dernière note. Pour les commentaires et recommandations, l'ID
// reprend celui du commentaire ou de la recommandation.
export function activityRef(actorUid: string, suffix: string) {
  return doc(db, 'activities', `${actorUid}_${suffix}`)
}

type BookRef = { workId: string; title: string; coverUrl: string | null }

export function makeActivity(
  actorUid: string,
  type: ActivityType,
  book: BookRef,
  createdAt: Timestamp,
  extra: Partial<Pick<Activity, 'status' | 'rating' | 'text' | 'targetUid' | 'spoiler' | 'page'>> = {},
): Omit<Activity, 'id'> {
  return {
    actorUid,
    type,
    workId: book.workId,
    title: book.title,
    coverUrl: book.coverUrl,
    status: extra.status ?? null,
    rating: extra.rating ?? null,
    text: extra.text ? snippet(extra.text, 280) : null,
    targetUid: extra.targetUid ?? null,
    spoiler: extra.spoiler ?? false,
    page: extra.page ?? null,
    reactions: {},
    createdAt,
  }
}

// Les 100 dernières activités du groupe, en temps réel
export function subscribeToFeed(callback: (activities: Activity[]) => void) {
  const q = query(collection(db, 'activities'), orderBy('createdAt', 'desc'), limit(100))
  return onSnapshot(
    q,
    (snapshot) => callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Activity)),
    (error) => console.error('Lecture du fil refusée :', error),
  )
}
