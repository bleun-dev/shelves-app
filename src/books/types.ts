// Un livre tel que l'app le manipule, quelle que soit la source (Open Library, Google Books…)
export type BookSummary = {
  workId: string          // identifiant de l'œuvre, ex. "OL45804W"
  title: string
  authors: string[]
  coverUrl: string | null // null si le livre n'a pas de couverture
  year: number | null     // année de première publication
  isbn?: string | null    // ISBN de l'édition affichée (française si possible) : sert à Google Books
  // Quand `title` est celui de l'édition française, le titre et la couverture de l'original
  originalTitle?: string | null
  originalCoverUrl?: string | null
  // Quelle édition afficher : choisie selon ce qui a été tapé (« The Poppy War » → original)
  edition?: 'fr' | 'original'
  // Notes et lecteurs sur Open Library (pour classer les « mieux notés »)
  ratingAvg?: number | null   // sur 5
  ratingCount?: number | null
  readers?: number | null     // « veulent le lire » + « l'ont lu »
}

// La fiche complète, affichée sur la page livre et mise en cache dans Firestore (books/{workId})
export type BookDetails = BookSummary & {
  description: string | null
  subjects: string[]
  // D'où vient le résumé : Google Books (en français) ou Open Library (souvent en anglais)
  descriptionSource: 'google' | 'openlibrary' | null
  enriched: boolean       // true = on a déjà cherché sur Google Books, pas la peine de recommencer
  olChecked?: boolean     // livre Google : true = on a déjà cherché son ISBN sur Open Library
  pageCount?: number | null           // nombre de pages (Google Books), pour la progression
  originalDescription?: string | null // résumé d'Open Library (souvent anglais), gardé quand
                                      // un résumé français le remplace
}

// Pour parcourir sans chercher un titre : par genre, par auteur, triés
export type DiscoverOptions = {
  subject?: string            // ex. 'fantasy' ou '"science fiction"'
  author?: string
  // trending = intérêt récent ; readinglog = les plus présents dans les listes de lecture ;
  // editions = les plus publiés ; new = les plus récents ; rating = note Open Library
  sort: 'trending' | 'rating' | 'editions' | 'new' | 'readinglog'
  frenchOnly?: boolean        // seulement les œuvres qui ont une édition française
  englishOnly?: boolean       // seulement les œuvres qui ont une édition anglaise
  sinceYear?: number          // seulement les œuvres publiées cette année-là ou après
  limit?: number
}

// Infos sur un auteur (page auteur)
export type AuthorInfo = {
  name: string
  birthDate: string | null
  deathDate: string | null
  workCount: number | null
  photoUrl: string | null
}

// Le contrat que toute source de livres doit respecter.
// Le reste de l'app ne connaît que cette interface, jamais Open Library directement.
export interface BookProvider {
  search(query: string, signal?: AbortSignal): Promise<BookSummary[]>
  getDetails(workId: string): Promise<BookDetails>
  discover(options: DiscoverOptions, signal?: AbortSignal): Promise<BookSummary[]>
  findByIsbn(isbn: string): Promise<BookSummary | null>
  getAuthor(name: string): Promise<AuthorInfo | null>
}
