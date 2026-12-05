import { QueryClient } from '@tanstack/react-query'

// Le cache des données qui viennent de l'extérieur (Open Library, Google Books, Wikidata,
// fiches livres). Une donnée déjà chargée s'affiche instantanément quand on revient sur
// un écran, et se rafraîchit en arrière-plan si elle a plus de 10 minutes.
// Les données Firestore en temps réel (étagères, fil…) n'en ont pas besoin : onSnapshot
// les tient déjà à jour.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10 * 60 * 1000,   // « fraîche » pendant 10 min : pas de nouvel appel
      gcTime: 30 * 60 * 1000,      // gardée en mémoire 30 min après le dernier usage
      retry: 1,                    // une seconde chance en cas d'erreur réseau
      refetchOnWindowFocus: false, // pas de rechargement à chaque retour sur l'onglet
    },
  },
})
