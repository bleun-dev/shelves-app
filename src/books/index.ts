import { openLibraryProvider } from './openLibrary'

// La source de livres utilisée par toute l'app pour chercher, parcourir et scanner.
// Google Books n'intervient qu'en complément sur la fiche livre (voir bookCache.ts).
export const bookProvider = openLibraryProvider

export type { BookDetails, BookSummary } from './types'
