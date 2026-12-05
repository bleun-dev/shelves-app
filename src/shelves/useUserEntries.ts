import { useEffect, useState } from 'react'
import { subscribeToUserEntries } from './userBooks'
import type { UserBook } from './types'

// Les étagères d'une personne, en temps réel.
// On garde l'uid avec les données : si on passe du profil d'un ami à un autre,
// on sait que les anciennes données ne correspondent plus (= chargement).
export function useUserEntries(uid: string) {
  const [state, setState] = useState<{ uid: string; entries: UserBook[] } | null>(null)

  useEffect(() => subscribeToUserEntries(uid, (entries) => setState({ uid, entries })), [uid])

  const loading = state?.uid !== uid
  return { entries: loading ? [] : state.entries, loading }
}
