import { deleteField, doc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'

export const REACTIONS = ['❤️', '🔥', '😂', '😮', '😢', '👏'] as const

// Une réaction par personne et par élément, rangée dans un champ `reactions` { uid: emoji }
// directement sur l'élément (activité du fil, ou critique = entrée userBooks).
// Pas de documents en plus à écouter : le fil reçoit les réactions avec les activités.
// La même réaction une deuxième fois la retire.
export async function react(
  collection: 'activities' | 'userBooks',
  id: string,
  uid: string,
  emoji: string | null,
) {
  await updateDoc(doc(db, collection, id), { [`reactions.${uid}`]: emoji ?? deleteField() })
}
