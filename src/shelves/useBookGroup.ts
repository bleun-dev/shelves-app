import { useEffect, useState } from 'react'
import { subscribeToAliasesOf, type BookAlias } from '../books/aliases'
import { subscribeToBookEntries, subscribeToBookKey } from './userBooks'
import type { UserBook } from './types'

// Tous les avis sur un livre, toutes éditions confondues :
// - les entrées de cette fiche
// - celles des fiches reliées : la fiche de référence (`rootId`) et toutes celles qui y sont
//   reliées (bookAliases → rootId). Ex. « La Guerre des pavots » (Google) et « The Poppy War »
// - celles qui ont la même clé titre + auteur (une autre édition, ajoutée séparément)
// Une personne n'apparaît qu'une fois : on garde son entrée la plus récente.
export function useBookGroup(workId: string, rootId: string | null, rawKey: string | null) {
  // Une clé sans titre utile (« Le ») ou sans auteur regrouperait des livres sans rapport
  const bookKey = rawKey && !rawKey.startsWith('|') && !rawKey.endsWith('|') ? rawKey : null
  const root = rootId ?? workId

  const [aliases, setAliases] = useState<BookAlias[]>([])
  const [byId, setById] = useState<UserBook[]>([])
  const [byKey, setByKey] = useState<UserBook[]>([])

  useEffect(() => subscribeToAliasesOf(root, setAliases), [root])

  // Chaîne triée : l'abonnement ne se relance que si la liste d'IDs change vraiment
  const ids = [...new Set([workId, root, ...aliases.map((a) => a.id)])].sort().join(',')
  useEffect(() => subscribeToBookEntries(ids.split(','), setById), [ids])

  useEffect(() => {
    if (!bookKey) return
    return subscribeToBookKey(bookKey, setByKey)
  }, [bookKey])

  const latestByUser = new Map<string, UserBook>()
  for (const entry of [...byId, ...(bookKey ? byKey : [])]) {
    const current = latestByUser.get(entry.uid)
    if (!current || entry.updatedAt.toMillis() > current.updatedAt.toMillis()) {
      latestByUser.set(entry.uid, entry)
    }
  }
  return { entries: [...latestByUser.values()], aliases, workIds: ids.split(',') }
}
