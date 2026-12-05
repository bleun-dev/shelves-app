import type { Timestamp } from 'firebase/firestore'
import type { Status } from '../shelves/types'

export type ActivityType = 'status' | 'rating' | 'review' | 'comment' | 'recommendation' | 'quote' | 'buddy'

// Un document de la collection activities : un événement du fil d'actualité.
// Les champs inutiles pour un type donné valent null.
export type Activity = {
  id: string
  actorUid: string
  type: ActivityType
  workId: string
  title: string
  coverUrl: string | null
  status: Status | null      // type 'status'
  rating: number | null      // type 'rating'
  text: string | null        // critique, commentaire ou message de recommandation (aperçu)
  targetUid: string | null   // à qui : l'auteur de la critique commentée, ou le destinataire
  spoiler?: boolean          // le texte dévoile l'intrigue
  page?: number | null       // citation : page
  reactions?: Record<string, string>
  createdAt: Timestamp
}
