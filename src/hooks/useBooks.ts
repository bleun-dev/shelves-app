import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { BookSummary } from '../books'

// Une liste de livres venue de l'extérieur (recherche, genre, nouveautés…), gérée par
// TanStack Query : `key` identifie la liste (null = rien à chercher).
// - Cache : revenir sur une recherche déjà faite l'affiche instantanément.
// - keepPreviousData : pendant qu'une nouvelle recherche charge, l'ancienne liste reste
//   affichée (atténuée) au lieu de disparaître : pas de clignotement en tapant.
// - Pas de « race condition » : chaque résultat est rangé sous sa propre clé.
export function useBooks(key: string | null, run: (signal: AbortSignal) => Promise<BookSummary[]>) {
  const query = useQuery({
    queryKey: ['books', key],
    queryFn: ({ signal }) => run(signal),
    enabled: key !== null,
    placeholderData: keepPreviousData,
  })
  return {
    loading: key !== null && query.isPending,          // rien à montrer encore
    refreshing: query.isPlaceholderData,               // on montre l'ancienne liste
    error: query.isError && !query.data,
    books: key === null ? null : (query.data ?? null),
  }
}
