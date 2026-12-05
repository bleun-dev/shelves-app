import type { Timestamp } from 'firebase/firestore'
import type { Status } from './types'

type Dates = { startedAt: Timestamp | null; finishedAt: Timestamp | null }

// Calcule les dates de début et de fin quand le statut change.
// Fonction "pure" : elle ne lit rien et n'écrit rien, elle calcule seulement.
// C'est le genre de logique qu'on peut tester facilement.
export function computeDates(
  previous: { status: Status } & Dates | null,
  next: Status,
  now: Timestamp,
): Dates {
  // Même statut qu'avant : on ne touche à rien
  if (previous && previous.status === next) {
    return { startedAt: previous.startedAt, finishedAt: previous.finishedAt }
  }

  switch (next) {
    case 'to_read':
      // Remis dans « À lire » : on repart de zéro
      return { startedAt: null, finishedAt: null }

    case 'reading':
      // Commencé maintenant (y compris une relecture d'un livre déjà lu)
      return { startedAt: now, finishedAt: null }

    case 'read':
    case 'abandoned':
      // Fini maintenant. On garde la date de début si le livre était en cours
      // (ou déjà fini/abandonné) ; s'il passe directement de « À lire » à « Lu »,
      // on ne connaît pas la date de début.
      return {
        startedAt: previous && previous.status !== 'to_read' ? previous.startedAt : null,
        finishedAt: now,
      }
  }
}
