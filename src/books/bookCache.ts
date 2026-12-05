import { doc, getDoc, setDoc, type DocumentData } from 'firebase/firestore'
import { db } from '../firebase'
import { bookProvider } from '.'
import { findFrenchExtras, getGoogleDetails, isGoogleId } from './googleBooks'
import type { BookDetails, BookSummary } from './types'

// Renvoie la fiche d'un livre :
// 1. depuis Firestore (books/{workId}) si un ami l'a déjà ouverte → rapide, aucun appel externe
// 2. sinon depuis Open Library, puis on l'enregistre dans Firestore pour les suivants
// 3. dans les deux cas, si on n'a encore jamais demandé à Google Books, on y cherche
//    le résumé français, une seule fois par livre pour tout le groupe
//
// `seen` = le résumé affiché dans la liste d'où l'on vient. On garde son titre (souvent
// celui de l'édition française), ses auteurs, sa couverture et son ISBN.
export async function getBookDetails(workId: string, seen?: BookSummary): Promise<BookDetails> {
  const ref = doc(db, 'books', workId)
  const cached = await getDoc(ref)

  let book: BookDetails
  if (cached.exists()) {
    book = normalize(workId, cached.data())
    if (book.enriched) return book
    // Fiche enregistrée avant l'ajout de Google Books : on la complète
    book = { ...book, isbn: book.isbn ?? seen?.isbn ?? null }
  } else if (isGoogleId(workId)) {
    // Livre trouvé seulement sur Google Books : sa fiche est déjà en français
    book = await getGoogleDetails(workId)
    if (seen?.title) book = { ...book, title: seen.title }
    await setDoc(ref, book)
    return book
  } else {
    const fetched = await bookProvider.getDetails(workId)
    const title = seen?.title ?? fetched.title
    // Le titre de l'œuvre (fetched) diffère du titre affiché : c'est l'original d'une traduction
    const translated = title !== fetched.title
    // Construit champ par champ : Firestore refuse les valeurs `undefined`
    book = {
      workId,
      title,
      originalTitle: seen?.originalTitle ?? (translated ? fetched.title : null),
      originalCoverUrl: seen?.originalCoverUrl ?? (translated ? fetched.coverUrl : null),
      authors: seen && seen.authors.length > 0 ? seen.authors : fetched.authors,
      coverUrl: seen?.coverUrl ?? fetched.coverUrl,
      year: seen?.year ?? fetched.year,
      isbn: seen?.isbn ?? null,
      description: fetched.description,
      subjects: fetched.subjects,
      descriptionSource: fetched.descriptionSource,
      enriched: false,
    }
  }

  try {
    const extras = await findFrenchExtras(book)
    book = {
      ...book,
      enriched: true, // même si Google n'a rien trouvé : inutile de redemander à chaque visite
      coverUrl: book.coverUrl ?? extras?.coverUrl ?? null,
      pageCount: book.pageCount ?? extras?.pageCount ?? null,
      ...(extras?.description
        ? {
            description: extras.description,
            descriptionSource: 'google' as const,
            // On garde le résumé Open Library pour ceux qui veulent la version originale
            originalDescription: book.descriptionSource === 'openlibrary' ? book.description : (book.originalDescription ?? null),
          }
        : {}),
    }
  } catch (error) {
    // Google injoignable ou quota dépassé : on garde la fiche Open Library,
    // `enriched` reste false et on réessaiera à la prochaine ouverture.
    console.warn('Google Books indisponible :', error)
  }

  await setDoc(ref, book)
  return book
}

// Les fiches enregistrées par une version précédente n'ont pas tous les champs
function normalize(workId: string, data: DocumentData): BookDetails {
  return {
    workId,
    title: data.title,
    authors: data.authors ?? [],
    coverUrl: data.coverUrl ?? null,
    year: data.year ?? null,
    isbn: data.isbn ?? null,
    description: data.description ?? null,
    subjects: data.subjects ?? [],
    descriptionSource: data.descriptionSource ?? (data.description ? 'openlibrary' : null),
    enriched: data.enriched ?? false,
    olChecked: data.olChecked ?? false,
    originalTitle: data.originalTitle ?? null,
    originalCoverUrl: data.originalCoverUrl ?? null,
    pageCount: data.pageCount ?? null,
    originalDescription: data.originalDescription ?? null,
  }
}

// L'édition originale d'une fiche (titre, couverture, résumé de l'œuvre sur Open Library),
// pour les fiches enregistrées avant qu'on garde les deux éditions. On la redemande à
// Open Library et on complète le cache pour tout le groupe.
export type OriginalEdition = { title: string; coverUrl: string | null; description: string | null }

export async function fetchOriginalEdition(book: BookDetails): Promise<OriginalEdition | null> {
  if (isGoogleId(book.workId)) return null
  const work = await bookProvider.getDetails(book.workId)
  await setDoc(
    doc(db, 'books', book.workId),
    {
      originalTitle: book.originalTitle ?? (work.title !== book.title ? work.title : null),
      originalCoverUrl: book.originalCoverUrl ?? work.coverUrl,
      originalDescription: work.description,
    },
    { merge: true },
  )
  return { title: work.title, coverUrl: work.coverUrl, description: work.description }
}
