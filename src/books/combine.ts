import type { BookSummary } from './types'

// « Le Nom du vent » et « le nom du vent ! » → "le nom du vent"
function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // retire les accents
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

// Clé d'un livre, indépendante de l'édition : titre sans petits mots + nom de famille
// de l'auteur. « La Vengeance de la veuve noire », Morgane Moncomble
// → "vengeance veuve noire|moncomble". Sert à dédoublonner la recherche ET à regrouper
// les avis des amis qui ont des éditions différentes du même livre.
export function bookKeyOf(title: string, authors: string[]): string {
  const lastName = normalize(authors[0] ?? '').split(' ').pop() ?? ''
  return `${words(title).join(' ')}|${lastName}`
}

function bookKey(b: BookSummary) {
  return bookKeyOf(b.title, b.authors)
}

// Résultats Open Library d'abord, puis ceux de Google Books qui ne sont PAS déjà dans la liste.
// Doublon = même ISBN, ou même titre + même nom d'auteur. Google renvoie souvent plusieurs
// éditions du même livre (poche, grand format) : on n'en garde qu'une.
export function mergeResults(openLibrary: BookSummary[], google: BookSummary[]): BookSummary[] {
  const isbns = new Set(openLibrary.map((b) => b.isbn).filter(Boolean))
  const keys = new Set(openLibrary.map(bookKey))
  const extra: BookSummary[] = []
  for (const book of google) {
    const key = bookKey(book)
    if ((book.isbn && isbns.has(book.isbn)) || keys.has(key)) continue
    keys.add(key)
    extra.push(book)
  }
  return [...openLibrary, ...extra]
}

// Lance les deux recherches en parallèle. Si Google échoue (quota, réseau),
// on affiche quand même les résultats d'Open Library.
export async function searchBoth(
  openLibrary: Promise<BookSummary[]>,
  google: Promise<BookSummary[]>,
): Promise<BookSummary[]> {
  const [ol, gb] = await Promise.allSettled([openLibrary, google])
  if (ol.status === 'rejected' && gb.status === 'rejected') throw ol.reason
  if (gb.status === 'rejected' && (gb.reason as Error).name !== 'AbortError') {
    console.warn('Google Books indisponible :', gb.reason)
  }
  return mergeResults(ol.status === 'fulfilled' ? ol.value : [], gb.status === 'fulfilled' ? gb.value : [])
}

// La recherche principale : Google Books et Open Library en même temps.
// - Google : métadonnées les plus complètes (titres français, parutions récentes)
// - Open Library : meilleur pour un titre tapé à moitié, et sait combien de lecteurs a
//   chaque livre (« The Assistant to the Villain » passe devant un vieux rapport de 1892)
// Un livre trouvé des deux côtés garde la fiche Google, avec le nombre de lecteurs d'Open Library.
// Si l'une des deux sources ne répond pas, on affiche l'autre.
export async function searchMain(
  google: () => Promise<BookSummary[]>,
  openLibrary: () => Promise<BookSummary[]>,
): Promise<BookSummary[]> {
  const [gb, ol] = await Promise.allSettled([google(), openLibrary()])
  for (const r of [gb, ol]) {
    if (r.status === 'rejected' && (r.reason as Error).name === 'AbortError') throw r.reason
  }
  if (gb.status === 'rejected' && ol.status === 'rejected') throw gb.reason
  if (gb.status === 'rejected') console.warn('Google Books indisponible :', gb.reason)
  const googleBooks = gb.status === 'fulfilled' ? gb.value : []
  const olBooks = ol.status === 'fulfilled' ? ol.value : []

  const readersByKey = new Map(olBooks.filter((b) => b.readers).map((b) => [bookKey(b), b.readers]))
  const withReaders = googleBooks.map((b) => (b.readers ? b : { ...b, readers: readersByKey.get(bookKey(b)) ?? null }))
  return mergeResults(mergeResults([], withReaders), olBooks)
}

// ---- Classement par pertinence ----
// Open Library renvoie parfois des résultats éloignés en premier (« Images d'Épinal » pour
// « vengeance de la veuve noire »), et le bon livre peut venir de Google, ajouté à la fin.
// On re-classe donc la liste fusionnée selon sa ressemblance avec ce qui a été tapé.

// Mots trop courants pour compter (« de », « la »…)
const STOP_WORDS = new Set([
  'le', 'la', 'les', 'l', 'de', 'des', 'du', 'd', 'un', 'une', 'et', 'a', 'au', 'aux', 'en',
  'the', 'of', 'and', 'an',
])

// Les mots d'une recherche, prêts à envoyer aux sources. Le dernier mot est peut-être
// encore en cours de frappe (« assistant to the vil ») : on le met à part.
export function queryTerms(query: string): { words: string[]; partial: string | null } {
  const all = normalize(query).split(' ').filter(Boolean)
  const typing = !/\s$/.test(query) && all.length > 1
  return typing ? { words: all.slice(0, -1), partial: all[all.length - 1] } : { words: all, partial: null }
}

function words(text: string): string[] {
  return normalize(text).split(' ').filter((w) => w && !STOP_WORDS.has(w))
}

// Score d'un livre pour une recherche :
// - la part des mots tapés qu'on retrouve dans le titre ou l'auteur (le plus important)
// - un bonus si le titre ressemble à la recherche dans son ensemble
// - le dernier mot compte s'il est juste commencé (« veuve no » trouve « noire »)
function coverageOf(book: BookSummary, queryWords: string[]): number {
  const textWords = [...words(book.title), ...(book.originalTitle ? words(book.originalTitle) : []), ...book.authors.flatMap(words)]
  return queryWords.filter((q, i) => textWords.some((w) => w === q || (i === queryWords.length - 1 && w.startsWith(q)))).length / queryWords.length
}

function score(book: BookSummary, queryWords: string[], query: string): number {
  if (queryWords.length === 0) return 0
  const titleWords = words(book.title)
  const textWords = [...titleWords, ...book.authors.flatMap(words)]

  const found = queryWords.filter((q, i) => {
    const isLast = i === queryWords.length - 1
    return textWords.some((w) => w === q || (isLast && w.startsWith(q)))
  }).length
  const coverage = found / queryWords.length

  // Quelle part du titre est expliquée par la recherche : favorise le titre exact
  // plutôt qu'un long titre qui contient un mot en commun
  const titleCoverage = titleWords.length
    ? titleWords.filter((w) => queryWords.includes(w)).length / titleWords.length
    : 0

  const exact = normalize(book.title) === normalize(query) ? 1 : 0
  return coverage * 3 + titleCoverage + exact
}

// (Utilisé par l'import, plus tolérant : « Harry Potter, Tome 1 : … » doit retrouver le livre.
// La barre de recherche utilise rankSearch, plus bas.)
// Trie du plus pertinent au moins pertinent. À pertinence à peu près égale, le livre qui a
// le plus de lecteurs passe devant, puis l'ordre d'origine est gardé. Si au moins un livre correspond très bien, on retire ceux
// qui ne contiennent même pas la moitié des mots tapés.
export function rankByQuery(books: BookSummary[], query: string): BookSummary[] {
  const queryWords = words(query)
  if (queryWords.length === 0) return books

  const scored = books.map((book, index) => {
    // On compare la recherche au titre français ET au titre original : « The Poppy War »
    // retrouve l'œuvre, et c'est l'édition originale qui sera affichée
    const french = score(book, queryWords, query)
    const original = book.originalTitle
      ? score({ ...book, title: book.originalTitle }, queryWords, query)
      : -1
    const edition = original > french ? ('original' as const) : ('fr' as const)
    return { book: { ...book, edition }, index, s: Math.max(french, original) }
  })
  const best = Math.max(...scored.map((x) => x.s))
  const goodMatch = best >= 3 * 0.8
  return scored
    .filter((x) => !goodMatch || x.s >= 3 * 0.5)
    .sort((a, b) => Math.round(b.s * 2) - Math.round(a.s * 2) || (b.book.readers ?? 0) - (a.book.readers ?? 0) || b.s - a.s || a.index - b.index)
    .map((x) => x.book)
}

// ---- Classement de la recherche de livres ----
// On part du principe que ce qui est tapé est juste : TOUS les mots (hors « the », « de »…)
// doivent se trouver dans le titre ou l'auteur. « shadow of the gods » ne montre donc pas
// « Shadow Fall ». Seulement si aucun livre ne les contient tous, on se contente de la moitié.
// Ensuite : le titre qui contient la recherche telle quelle passe en premier, puis, à
// pertinence égale, le livre le plus lu.
export function rankSearch(books: BookSummary[], query: string): BookSummary[] {
  const queryWords = words(query)
  if (queryWords.length === 0) return books
  const phrase = normalize(query)
  const real = books.filter((b) => !/^untitled\b/i.test(b.title)) // « Untitled John Gwynne 2 » : pas encore de titre

  const scored = real.map((book, index) => {
    const variants = [book.title, ...(book.originalTitle ? [book.originalTitle] : [])].map((t, i) => {
      const title = normalize(t)
      const contains = ` ${title} `.includes(` ${phrase}`) // la recherche telle quelle (le dernier mot peut être en cours)
      const starts = title.startsWith(phrase) || title.replace(/^(the|le|la|les|l) /, '').startsWith(phrase)
      const s = score({ ...book, title: t }, queryWords, query) + (contains ? 3 : 0) + (starts ? 1 : 0)
      return { s, edition: i === 0 ? ('fr' as const) : ('original' as const) }
    })
    const best = variants.reduce((a, b) => (b.s > a.s ? b : a))
    return { book: { ...book, edition: best.edition }, index, s: best.s, coverage: coverageOf(book, queryWords) }
  })
  const complete = scored.filter((x) => x.coverage === 1)
  const kept = complete.length > 0 ? complete : scored.filter((x) => x.coverage >= 0.5)
  return kept
    .sort((a, b) => Math.round(b.s * 2) - Math.round(a.s * 2) || (b.book.readers ?? 0) - (a.book.readers ?? 0) || b.s - a.s || a.index - b.index)
    .map((x) => x.book)
}
