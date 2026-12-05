import { readFileSync } from 'node:fs'
import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

// La clé de service Firebase donne au script un accès « administrateur » à Firestore :
// il passe outre les règles de sécurité. Elle ne doit JAMAIS être dans le dépôt Git.
// FIREBASE_SERVICE_ACCOUNT contient soit le JSON lui-même, soit le chemin du fichier
// (c'est ce que fait une variable GitLab de type « Fichier »).
function loadServiceAccount() {
  const value = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!value) throw new Error('Variable FIREBASE_SERVICE_ACCOUNT manquante (voir README, « Calcul de nuit »).')
  const json = value.trim().startsWith('{') ? value : readFileSync(value, 'utf8')
  return JSON.parse(json)
}

initializeApp({ credential: cert(loadServiceAccount()) })
export const db = getFirestore()

// Écrit beaucoup de documents d'un coup, par paquets de 400 (limite Firestore : 500 par lot)
export async function writeAll(docs: { path: string; data: Record<string, unknown> }[]) {
  for (let i = 0; i < docs.length; i += 400) {
    const batch = db.batch()
    docs.slice(i, i + 400).forEach((d) => batch.set(db.doc(d.path), d.data))
    await batch.commit()
  }
}
