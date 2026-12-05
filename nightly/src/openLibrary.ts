import { genresOf } from '../../src/books/genres.ts'
import { fetchJson, sleep } from './http.ts'

type Doc = {
  key: string; title: string; author_name?: string[]; cover_i?: number; first_publish_year?: number
  subject?: string[]; language?: string[]
  editions?: { docs: { title?: string; language?: string[]; cover_i?: number }[] }
}

export type Resolved = {
  workId: string
  title: string               // titre de l'édition française si elle existe
  originalTitle: string | null
  authors: string[]
  coverUrl: string | null
  year: number | null
  genres: string[]
  hasFrench: boolean
}

const cover = (id?: number) => (id ? `https://covers.openlibrary.org/b/id/${id}-M.jpg` : null)

// Retrouve un livre (titre + auteur) sur Open Library, pour obtenir son workId (les fiches
// de l'app en ont besoin), son titre français, ses genres. Open Library demande d'aller
// doucement : une requête toutes les 400 ms au plus.
export async function resolveOnOpenLibrary(title: string, author: string): Promise<Resolved | null> {
  await sleep(400)
  const params = new URLSearchParams({
    q: `${title} ${author}`.trim(),
    lang: 'fr',
    limit: '1',
    fields: 'key,title,author_name,cover_i,first_publish_year,subject,language,editions,editions.title,editions.language,editions.cover_i',
  })
  const data = await fetchJson<{ docs: Doc[] }>(`https://openlibrary.org/search.json?${params}`).catch(() => null)
  const doc = data?.docs[0]
  if (!doc) return null
  const french = doc.editions?.docs?.[0]?.language?.includes('fre') ? doc.editions.docs[0] : null
  const frenchTitle = french?.title && french.title !== doc.title ? french.title : null
  return {
    workId: doc.key.replace('/works/', ''),
    title: frenchTitle ?? doc.title,
    originalTitle: frenchTitle ? doc.title : null,
    authors: doc.author_name ?? [],
    coverUrl: cover(french?.cover_i ?? doc.cover_i),
    year: doc.first_publish_year ?? null,
    genres: genresOf(doc.subject ?? []).map((g) => g.id),
    hasFrench: (doc.language ?? []).includes('fre'),
  }
}
