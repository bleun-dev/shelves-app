import type { AuthorInfo, BookDetails, BookProvider, BookSummary, DiscoverOptions } from './types'
import { queryTerms } from './combine'

const BASE_URL = 'https://openlibrary.org'

// Forme brute d'un résultat de search.json (seulement les champs qu'on demande)
type OpenLibraryDoc = {
  key: string               // "/works/OL45804W"
  title: string
  author_name?: string[]
  cover_i?: number
  first_publish_year?: number
  // L'édition la plus pertinente (avec lang=fr : l'édition française quand elle existe)
  editions?: { docs: OpenLibraryEditionDoc[] }
  ratings_average?: number
  ratings_count?: number
  want_to_read_count?: number
  already_read_count?: number
}

type OpenLibraryEditionDoc = {
  key: string
  title?: string
  language?: string[]   // codes à 3 lettres : "fre", "eng"…
  cover_i?: number
  isbn?: string[]
}

// Forme brute de /works/{id}.json
type OpenLibraryWork = {
  title: string
  // La description est soit du texte, soit un objet { type, value } selon les livres
  description?: string | { value: string }
  covers?: number[]
  subjects?: string[]
  first_publish_date?: string
  authors?: { author: { key: string } }[]
}

export function coverUrl(coverId: number, size: 'S' | 'M' | 'L' = 'M'): string {
  return `https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg`
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, { signal })
  if (!response.ok) {
    throw new Error(`Open Library a répondu ${response.status} pour ${path}`)
  }
  return response.json()
}

// Préfère l'ISBN-13, qui est celui imprimé sous le code-barres
function pickIsbn(isbns: string[] = []): string | null {
  return isbns.find((i) => i.length === 13) ?? isbns[0] ?? null
}

// Convertit le format Open Library vers notre format BookSummary.
// Si Open Library renvoie une édition française, on affiche SON titre et SA couverture
// (« Le Nom du vent ») plutôt que ceux de l'œuvre (« The Name of the Wind »).
function toBookSummary(doc: OpenLibraryDoc): BookSummary {
  const edition = doc.editions?.docs?.[0]
  const french = edition?.language?.includes('fre') ? edition : null
  const cover = french?.cover_i ?? doc.cover_i
  const translated = french?.title && french.title !== doc.title
  return {
    workId: doc.key.replace('/works/', ''),
    title: french?.title ?? doc.title,
    authors: doc.author_name ?? [],
    coverUrl: cover ? coverUrl(cover) : null,
    year: doc.first_publish_year ?? null,
    isbn: french ? pickIsbn(french.isbn) : null,
    // On garde l'original pour pouvoir afficher l'une ou l'autre édition
    originalTitle: translated ? doc.title : null,
    originalCoverUrl: translated && doc.cover_i ? coverUrl(doc.cover_i) : null,
    ratingAvg: doc.ratings_average ?? null,
    ratingCount: doc.ratings_count ?? null,
    readers: (doc.want_to_read_count ?? 0) + (doc.already_read_count ?? 0) || null,
  }
}

// Forme brute de /isbn/{isbn}.json (une édition précise)
type OpenLibraryEdition = {
  title: string
  covers?: number[]
  works?: { key: string }[]
}

// On ne demande que ces champs : la réponse est beaucoup plus légère et rapide
// editions.* : on demande aussi la meilleure édition (titre, langue, couverture, ISBN)
const FIELDS = [
  'key,title,author_name,cover_i,first_publish_year',
  'ratings_average,ratings_count,want_to_read_count,already_read_count',
  'editions,editions.key,editions.title,editions.language,editions.cover_i,editions.isbn',
].join(',')

async function runSearch(params: URLSearchParams, signal?: AbortSignal) {
  params.set('lang', 'fr') // privilégie les titres français quand ils existent
  params.set('fields', FIELDS)
  const data = await getJson<{ docs: OpenLibraryDoc[] }>(`/search.json?${params}`, signal)
  return data.docs.map(toBookSummary)
}

// Open Library écrit "fantasy" dans q sous la forme subject:fantasy, et le filtre
// language:fre exclut les œuvres sans édition française (lang=fr, lui, ne fait que privilégier).
function discoverParams({ subject, author, frenchOnly, englishOnly, sinceYear, limit = 20 }: DiscoverOptions) {
  const q = [
    subject && `subject:${subject}`,
    frenchOnly && 'language:fre',
    englishOnly && 'language:eng',
    // Syntaxe de recherche d'Open Library : un intervalle d'années, « * » = sans limite
    sinceYear && `first_publish_year:[${sinceYear} TO *]`,
  ].filter(Boolean).join(' ')
  const params = new URLSearchParams({ limit: String(limit) })
  if (q) params.set('q', q)
  if (author) params.set('author', author)
  return params
}

export const openLibraryProvider: BookProvider = {
  // Le dernier mot peut être en cours de frappe : « assistant to the vil » cherche « vil* ».
  // (Le tri final, titres et auteurs seulement, est fait par rankSearch.)
  async search(query, signal) {
    const { words, partial } = queryTerms(query)
    if (partial && partial.length >= 3) {
      const found = await runSearch(new URLSearchParams({ q: `${words.join(' ')} ${partial}*`, limit: '20' }), signal).catch((error) => {
        if ((error as Error).name === 'AbortError') throw error
        return [] as BookSummary[]
      })
      if (found.length > 0) return found
    }
    return runSearch(new URLSearchParams({ q: query, limit: '20' }), signal)
  },

  async discover(options, signal) {
    const params = discoverParams(options)
    params.set('sort', options.sort)
    try {
      return await runSearch(params, signal)
    } catch (error) {
      if ((error as Error).name === 'AbortError') throw error
      // L'API est expérimentale : si ce tri n'est pas accepté, on réessaie sans tri
      return runSearch(discoverParams(options), signal)
    }
  },

  async findByIsbn(isbn) {
    const clean = isbn.replace(/[^0-9Xx]/g, '')
    const response = await fetch(`${BASE_URL}/isbn/${clean}.json`)
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`Open Library a répondu ${response.status}`)
    const edition: OpenLibraryEdition = await response.json()
    const workKey = edition.works?.[0]?.key
    if (!workKey) return null
    // On garde le titre de l'édition scannée (souvent le titre français) ;
    // les auteurs et l'année seront complétés par la fiche de l'œuvre.
    return {
      workId: workKey.replace('/works/', ''),
      title: edition.title,
      authors: [],
      coverUrl: edition.covers?.[0] && edition.covers[0] > 0 ? coverUrl(edition.covers[0]) : null,
      year: null,
      isbn: clean,
    }
  },

  async getAuthor(name): Promise<AuthorInfo | null> {
    type Doc = { key: string; name: string; birth_date?: string; death_date?: string; work_count?: number }
    const params = new URLSearchParams({ q: name, limit: '1' })
    const data = await getJson<{ docs: Doc[] }>(`/search/authors.json?${params}`)
    const author = data.docs[0]
    if (!author) return null
    return {
      name: author.name,
      birthDate: author.birth_date ?? null,
      deathDate: author.death_date ?? null,
      workCount: author.work_count ?? null,
      // default=false : renvoie une erreur 404 au lieu d'une image vide si pas de photo
      photoUrl: `https://covers.openlibrary.org/a/olid/${author.key}-M.jpg?default=false`,
    }
  },

  async getDetails(workId): Promise<BookDetails> {
    const work = await getJson<OpenLibraryWork>(`/works/${workId}.json`)

    // Une œuvre ne contient que les identifiants de ses auteurs : on récupère leurs noms
    // en parallèle avec Promise.all (souvent 1 ou 2 auteurs).
    const authorKeys = (work.authors ?? []).map((a) => a.author.key)
    const authors = await Promise.all(
      authorKeys.map((key) => getJson<{ name: string }>(`${key}.json`).then((a) => a.name)),
    )

    const description =
      typeof work.description === 'string' ? work.description : work.description?.value ?? null
    const year = work.first_publish_date?.match(/\d{4}/)?.[0]

    return {
      workId,
      title: work.title,
      authors,
      coverUrl: work.covers?.[0] && work.covers[0] > 0 ? coverUrl(work.covers[0]) : null,
      year: year ? Number(year) : null,
      description,
      subjects: (work.subjects ?? []).slice(0, 10),
      isbn: null,
      descriptionSource: description ? 'openlibrary' : null,
      enriched: false,
    }
  },
}
