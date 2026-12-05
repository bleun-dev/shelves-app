// Google Books complète Open Library sur deux points :
// 1. ENRICHIR une fiche Open Library : résumé en français, couverture de secours
// 2. TROUVER les livres qu'Open Library n'a pas encore (souvent les parutions récentes
//    en français). Ces livres ont un identifiant "G-{id Google}" au lieu de "OL…W".
import { queryTerms } from './combine'
import type { BookDetails, BookSummary } from './types'

const BASE_URL = 'https://www.googleapis.com/books/v1/volumes'
// Facultative : sans clé, l'API marche aussi, avec un quota plus faible et partagé
const API_KEY = import.meta.env.VITE_GOOGLE_BOOKS_API_KEY as string | undefined

export const GOOGLE_PREFIX = 'G-'

export function isGoogleId(workId: string) {
  return workId.startsWith(GOOGLE_PREFIX)
}

type Volume = {
  id: string
  volumeInfo: {
    title?: string
    subtitle?: string
    authors?: string[]
    language?: string            // code à 2 lettres : "fr"
    publishedDate?: string       // "2026", "2026-03" ou "2026-03-12"
    description?: string         // peut contenir du HTML (<p>, <br>, <b>…)
    categories?: string[]        // ex. "Fiction / Fantasy / Epic"
    pageCount?: number
    imageLinks?: { thumbnail?: string; smallThumbnail?: string }
    industryIdentifiers?: { type: string; identifier: string }[]
  }
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`Google Books a répondu ${response.status}`)
  return response.json()
}

function withKey(params: URLSearchParams) {
  if (API_KEY) params.set('key', API_KEY)
  return params
}

async function searchVolumes(q: string, max: number, signal?: AbortSignal, french = true): Promise<Volume[]> {
  const params = withKey(new URLSearchParams({ q, printType: 'books', maxResults: String(max) }))
  if (french) params.set('langRestrict', 'fr')
  const data = await getJson<{ items?: Volume[] }>(`${BASE_URL}?${params}`, signal)
  return data.items ?? []
}

function toSummary(v: Volume): BookSummary {
  const info = v.volumeInfo
  const isbn = info.industryIdentifiers?.find((i) => i.type === 'ISBN_13')?.identifier
    ?? info.industryIdentifiers?.find((i) => i.type === 'ISBN_10')?.identifier
  const year = info.publishedDate?.match(/\d{4}/)?.[0]
  return {
    workId: `${GOOGLE_PREFIX}${v.id}`,
    title: info.title ?? 'Sans titre',
    authors: info.authors ?? [],
    coverUrl: secureCover(info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail),
    year: year ? Number(year) : null,
    isbn: isbn ?? null,
  }
}

// ---- 1. Recherche (livres absents d'Open Library) ----

// Recherche libre, en français par défaut. `q` accepte la syntaxe Google : "inauthor:Nom"
export async function searchGoogle(q: string, signal?: AbortSignal, max = 20): Promise<BookSummary[]> {
  const volumes = await searchVolumes(q, max, signal)
  return volumes.filter((v) => v.volumeInfo.language === 'fr').map(toSummary)
}

// La recherche principale de l'app : toutes les éditions françaises et anglaises
// (« La Guerre des pavots » comme « The Poppy War »)
// On écarte ce qui n'est pas un livre qu'on lit : sans auteur ni ISBN, ce sont presque
// toujours des revues, rapports ou annuaires numérisés (« Federal Register », « Law Reports 1889 »)
// Google cherche partout (y compris dans le texte des livres) : on lui demande les mots
// dans le TITRE (intitle:). S'il ne trouve presque rien : sans le dernier mot s'il est court
// (peut-être pas fini de taper), puis dans l'AUTEUR (« john gwynne »).
export async function searchGoogleAll(q: string, signal?: AbortSignal, max = 30): Promise<BookSummary[]> {
  const { words, partial } = queryTerms(q)
  const all = partial ? [...words, partial] : words
  if (all.length === 0) return []
  const run = (field: string, list: string[]) => searchVolumes(list.map((w) => `${field}:${w}`).join(' '), max, signal, false)
  let volumes = await run('intitle', all)
  if (volumes.length < 3 && partial && partial.length < 5 && words.length > 0) volumes = [...volumes, ...(await run('intitle', words))]
  if (volumes.length < 3) volumes = [...volumes, ...(await run('inauthor', all))]
  return volumes
    .filter((v) => ['fr', 'en'].includes(v.volumeInfo.language ?? ''))
    .filter((v) => (v.volumeInfo.authors?.length ?? 0) > 0 && (v.volumeInfo.industryIdentifiers ?? []).some((i) => i.type.startsWith('ISBN')))
    .map(toSummary)
}

// Les parutions les plus récentes en français pour une catégorie (« Nouveautés »).
// Google renvoie souvent plusieurs éditions du même livre : on n'en garde qu'une.
export async function newestInSubject(subject: string, signal?: AbortSignal, lang: 'fr' | 'en' = 'fr'): Promise<BookSummary[]> {
  const params = withKey(new URLSearchParams({
    q: `subject:${subject}`, langRestrict: lang, printType: 'books', orderBy: 'newest', maxResults: '40',
  }))
  const data = await getJson<{ items?: Volume[] }>(`${BASE_URL}?${params}`, signal)
  const seen = new Set<string>()
  return (data.items ?? [])
    .filter((v) => v.volumeInfo.language === lang && v.volumeInfo.imageLinks)
    .map(toSummary)
    .filter((b) => {
      const key = `${b.title.toLowerCase()}|${b.authors[0] ?? ''}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}

// Un livre précis par son ISBN, quelle que soit sa langue (pour le scanner)
export async function findGoogleByIsbn(isbn: string): Promise<BookSummary | null> {
  const volumes = await searchVolumes(`isbn:${isbn.replace(/[^0-9Xx]/g, '')}`, 1, undefined, false)
  return volumes[0] ? toSummary(volumes[0]) : null
}

export async function getGoogleDetails(workId: string): Promise<BookDetails> {
  const id = workId.slice(GOOGLE_PREFIX.length)
  const volume = await getJson<Volume>(`${BASE_URL}/${encodeURIComponent(id)}?${withKey(new URLSearchParams())}`)
  const description = volume.volumeInfo.description ? htmlToText(volume.volumeInfo.description) : null
  return {
    ...toSummary(volume),
    description,
    // "Fiction / Fantasy / Epic" → ["Fiction", "Fantasy", "Epic"] : sert à deviner les genres
    subjects: [...new Set((volume.volumeInfo.categories ?? []).flatMap((c) => c.split(' / ')))].slice(0, 10),
    descriptionSource: description ? 'google' : null,
    enriched: true,
    pageCount: volume.volumeInfo.pageCount ?? null,
  }
}

// ---- 2. Enrichissement d'une fiche Open Library ----

export type FrenchExtras = { description: string | null; coverUrl: string | null; pageCount: number | null }

type Lookup = { title: string; authors: string[]; isbn?: string | null }

// Cherche l'édition française d'un livre : d'abord par ISBN (exact), sinon par titre + auteur.
// Renvoie null si Google n'a rien en français. Lance une erreur si Google ne répond pas
// (quota, réseau) : l'appelant pourra réessayer plus tard.
export async function findFrenchExtras(book: Lookup): Promise<FrenchExtras | null> {
  const queries: string[] = []
  if (book.isbn) queries.push(`isbn:${book.isbn}`)
  const author = book.authors[0]
  queries.push(`intitle:${book.title}${author ? ` inauthor:${author}` : ''}`)

  for (const q of queries) {
    const volumes = await searchVolumes(q, 5)
    const french = volumes.filter((v) => v.volumeInfo.language === 'fr')
    // On préfère une édition française qui a un résumé
    const best = french.find((v) => v.volumeInfo.description) ?? french[0]
    if (best) {
      const info = best.volumeInfo
      return {
        description: info.description ? htmlToText(info.description) : null,
        coverUrl: secureCover(info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail),
        pageCount: info.pageCount ?? null,
      }
    }
  }
  return null
}

// Les résumés Google contiennent parfois du HTML : on garde les retours à la ligne,
// on retire les balises, et le navigateur décode les &eacute; et compagnie.
function htmlToText(html: string): string {
  const withBreaks = html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n')
  const text = new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent ?? ''
  return text.replace(/\n{3,}/g, '\n\n').trim()
}

// Google renvoie des URL en http:// (bloquées sur un site en https) avec un effet « page cornée »
function secureCover(url?: string): string | null {
  return url ? url.replace('http://', 'https://').replace('&edge=curl', '') : null
}
