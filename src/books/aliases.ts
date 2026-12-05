import {
  collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, query, setDoc, Timestamp, where, writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase'
import { openLibraryProvider } from './openLibrary'
import { isGoogleId } from './googleBooks'
import type { BookDetails } from './types'

// bookAliases/{ID d'une fiche} → { to: ID de la fiche de référence }
// « Cette fiche est le même livre que celle-là. » Chaque fiche garde son titre, sa couverture
// et son résumé (française d'un côté, originale de l'autre), mais elles partagent les AVIS :
// toutes les fiches reliées à la même référence affichent les avis de toutes les autres.
export type BookAlias = {
  id: string                 // l'ancien ID (celui qui redirige)
  to: string
  fromTitle: string          // pour l'afficher (« Éditions regroupées ici »)
  createdBy: string
  reason: 'isbn' | 'manual'
  createdAt: Timestamp
}

const aliasRef = (id: string) => doc(db, 'bookAliases', id)

// Suit les liens jusqu'à la fiche de référence (A → B → C donne C)
export async function resolveAlias(workId: string): Promise<string> {
  let id = workId
  for (let hop = 0; hop < 5; hop++) {
    const snap = await getDoc(aliasRef(id))
    if (!snap.exists()) return id
    id = snap.data().to as string
  }
  return id
}

export async function createAlias(
  fromId: string, toId: string, fromTitle: string, uid: string, reason: BookAlias['reason'],
): Promise<string> {
  const target = await resolveAlias(toId)
  // Refuse les boucles : A → B alors que B mène déjà à A
  if (target === fromId) throw new Error('Ces deux fiches sont déjà regroupées.')

  const batch = writeBatch(db)
  batch.set(aliasRef(fromId), { to: target, fromTitle, createdBy: uid, reason, createdAt: Timestamp.now() })
  // Les fiches qui pointaient vers fromId pointent désormais directement vers la cible,
  // pour que la fiche commune les retrouve toutes en une requête
  const pointing = await getDocs(query(collection(db, 'bookAliases'), where('to', '==', fromId)))
  pointing.docs.forEach((d) => batch.update(d.ref, { to: target }))
  await batch.commit()
  return target
}

export function deleteAlias(fromId: string) {
  return deleteDoc(aliasRef(fromId))
}

// Les fiches regroupées sous `workId`, en temps réel
export function subscribeToAliasesOf(workId: string, callback: (aliases: BookAlias[]) => void) {
  return onSnapshot(
    query(collection(db, 'bookAliases'), where('to', '==', workId)),
    (snapshot) => callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as BookAlias)),
    (error) => console.error('Lecture des regroupements refusée :', error),
  )
}

// Un livre trouvé sur Google (G-…) existe peut-être sur Open Library : on cherche son ISBN.
// Si oui, on relie les deux fiches (une seule fois pour tout le groupe) et on renvoie l'ID
// de la fiche de référence. Dans tous les cas, on note qu'on a vérifié pour ne pas recommencer.
export async function linkGoogleToOpenLibrary(book: BookDetails, uid: string): Promise<string | null> {
  if (!isGoogleId(book.workId) || book.olChecked) return null
  let target: string | null = null
  if (book.isbn) {
    const found = await openLibraryProvider.findByIsbn(book.isbn).catch(() => null)
    if (found) target = await createAlias(book.workId, found.workId, book.title, uid, 'isbn')
  }
  await setDoc(doc(db, 'books', book.workId), { olChecked: true }, { merge: true })
  return target
}
