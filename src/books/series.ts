// Les autres tomes d'une série, d'après Wikidata (la base de connaissances libre de Wikipédia).
// On retrouve l'œuvre par son titre exact (français ou original) et le nom de son auteur,
// puis tous les livres rattachés à la même série, dans l'ordre des tomes.

export type SeriesBook = { title: string; ordinal: number | null; year: number | null; item: string }
export type Series = { name: string; books: SeriesBook[] }

const ENDPOINT = 'https://query.wikidata.org/sparql?format=json&query='

// Échappe un titre pour l'écrire entre guillemets dans la requête
const literal = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`

function buildQuery(titles: string[], authorLastName: string) {
  const labels = titles.flatMap((t) => ['fr', 'en'].map((lang) => `${literal(t)}@${lang}`)).join(' ')
  return `SELECT ?series ?seriesLabel ?book ?bookLabel ?ord ?date WHERE {
  VALUES ?label { ${labels} }
  ?work rdfs:label ?label ; wdt:P50 ?author .
  { ?work wdt:P179 ?series } UNION { ?work wdt:P361 ?series . ?series wdt:P31/wdt:P279* wd:Q277759 }
  ?author rdfs:label ?an . FILTER(LANG(?an) IN ("fr", "en") && CONTAINS(LCASE(STR(?an)), ${literal(authorLastName.toLowerCase())}))
  { ?book p:P179 ?st . ?st ps:P179 ?series . OPTIONAL { ?st pq:P1545 ?ord } }
  UNION { ?book wdt:P361 ?series . ?book wdt:P50 ?author }
  OPTIONAL { ?book wdt:P577 ?date }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". }
} LIMIT 200`
}

type Binding = Record<string, { value: string } | undefined>

export async function findSeries(titles: string[], author: string, signal?: AbortSignal): Promise<Series | null> {
  const clean = [...new Set(titles.map((t) => t.trim()).filter(Boolean))].slice(0, 4)
  const lastName = author.trim().split(/\s+/).pop() ?? ''
  if (clean.length === 0 || lastName.length < 2) return null
  const response = await fetch(ENDPOINT + encodeURIComponent(buildQuery(clean, lastName)), {
    signal, headers: { Accept: 'application/sparql-results+json' },
  })
  if (!response.ok) throw new Error(`Wikidata a répondu ${response.status}`)
  const rows: Binding[] = (await response.json()).results.bindings

  // Plusieurs séries possibles (cycle et sous-série) : on garde la plus fournie
  const bySeries = new Map<string, { name: string; books: Map<string, SeriesBook> }>()
  for (const r of rows) {
    const id = r.series?.value
    const item = r.book?.value
    const title = r.bookLabel?.value
    // Un libellé « Q12345 » = pas de nom en français ni en anglais : on l'ignore
    if (!id || !item || !title || /^Q\d+$/.test(title)) continue
    const group = bySeries.get(id) ?? { name: r.seriesLabel?.value ?? '', books: new Map() }
    const ordinal = r.ord?.value ? Number.parseFloat(r.ord.value) : null
    const year = r.date?.value ? Number(r.date.value.slice(0, 4)) : null
    const known = group.books.get(item)
    group.books.set(item, {
      item, title,
      ordinal: known?.ordinal ?? (Number.isFinite(ordinal) ? ordinal : null),
      year: known?.year && year ? Math.min(known.year, year) : known?.year ?? year,
    })
    bySeries.set(id, group)
  }
  const best = [...bySeries.values()].sort((a, b) => b.books.size - a.books.size)[0]
  if (!best || best.books.size < 2) return null
  const books = [...best.books.values()].sort((a, b) =>
    (a.ordinal ?? 999) - (b.ordinal ?? 999) || (a.year ?? 9999) - (b.year ?? 9999))
  return { name: best.name, books }
}
