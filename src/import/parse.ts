// Lecture des exports Goodreads et Babelio (fichiers CSV).
// Fonctions pures : aucune requête, aucun accès à Firestore.

import type { Status } from '../shelves/types'

export type Source = 'goodreads' | 'babelio'

// Une ligne de l'export, traduite dans le vocabulaire de l'app
export type ImportRow = {
  title: string
  authors: string[]
  isbn: string | null
  status: Status
  rating: number | null        // sur 10 (demi-étoiles), comme dans l'app
  review: string | null
  reviewSpoiler: boolean
  tags: string[]
  owned: boolean
  finishedAt: Date | null
  addedAt: Date | null
}

export type ParsedFile = { source: Source; rows: ImportRow[]; skipped: number }

// ---- Texte du fichier ----
// Goodreads écrit en UTF-8 ; les vieux exports Babelio en Windows-1252.
export function decodeFile(buffer: ArrayBuffer): string {
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    text = new TextDecoder('windows-1252').decode(buffer)
  }
  return text.replace(/^﻿/, '')
}

// ---- CSV : guillemets, retours à la ligne dans les critiques, séparateur , ou ; ----
export function parseCsv(text: string): string[][] {
  const firstLine = text.slice(0, text.indexOf('\n') === -1 ? undefined : text.indexOf('\n'))
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') {
        quoted = false
      } else {
        field += c
      }
    } else if (c === '"') {
      quoted = true
    } else if (c === sep) {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      if (row.some((f) => f.trim() !== '')) rows.push(row)
      row = []
      field = ''
    } else {
      field += c
    }
  }
  row.push(field)
  if (row.some((f) => f.trim() !== '')) rows.push(row)
  return rows
}

// ---- Petites aides ----
const clean = (s: string | undefined) => (s ?? '').trim()

// Babelio écrit certains caractères en code HTML (« &#268;apek », parfois « &#268,apek »)
export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+)[;,]?/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, '\'')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
}

// Goodreads : critique en HTML (<br/>, <i>…)
function htmlToText(s: string): string {
  return decodeEntities(s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, ''))
    .replace(/\n{3,}/g, '\n\n').trim()
}

// ISBN : Goodreads l'écrit ="9782070…" pour qu'Excel ne l'abîme pas
export function cleanIsbn(s: string | undefined): string | null {
  const digits = clean(s).replace(/[^0-9Xx]/g, '')
  return digits.length === 10 || digits.length === 13 ? digits : null
}

// « 2023/05/14 », « 2013-07-02 22:12:45 »
function parseDate(s: string | undefined): Date | null {
  const m = clean(s).match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12)
  return Number.isNaN(d.getTime()) ? null : d
}

// Note sur 5 (« 4 », « 4.5 », « 4,5 ») → sur 10 ; 0 = pas de note
function ratingOutOf10(s: string | undefined): number | null {
  const n = Number(clean(s).replace(',', '.'))
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.min(10, Math.max(1, Math.round(n * 2)))
}

// « The Poppy War (The Poppy War, #1) » → « The Poppy War »
export function stripSeries(title: string): string {
  return title.replace(/\s*\([^()]*#\s*[\d.]+\)\s*$/, '').trim() || title
}

// Babelio écrit les noms « Nom Prénom » : « Malet Jean-Baptiste », « Le Guin Ursula K. »,
// « Kuang R. F. ». On remet le prénom (et ses initiales) devant.
export function babelioAuthor(raw: string): string {
  const tokens = decodeEntities(raw).trim().split(/\s+/).filter(Boolean)
  if (tokens.length < 2) return tokens.join(' ')
  let i = tokens.length
  while (i > 1 && /^(\p{Lu}\.)+(-\p{Lu}\.)?$/u.test(tokens[i - 1])) i--      // initiales finales
  if (i > 1 && /^\p{Lu}[\p{L}'’-]+$/u.test(tokens[i - 1]) && i - 1 >= 1) i--  // puis un prénom
  if (i === tokens.length) return tokens.join(' ')
  return [...tokens.slice(i), ...tokens.slice(0, i)].join(' ')
}

const GOODREADS_STATUS: Record<string, Status> = {
  'read': 'read', 'currently-reading': 'reading', 'to-read': 'to_read',
  'did-not-finish': 'abandoned', 'dnf': 'abandoned', 'abandoned': 'abandoned',
}
const EXCLUSIVE = new Set(['read', 'currently-reading', 'to-read'])

function babelioStatus(s: string): Status {
  const v = clean(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  if (v.startsWith('lu')) return 'read'
  if (v.startsWith('en cours')) return 'reading'
  if (v.startsWith('abandon')) return 'abandoned'
  return 'to_read' // « A lire », « Pense-bête », « Wishlist »
}

const MAX_TAGS = 10
const tagsFrom = (list: string) =>
  list.split(',').map((t) => t.trim()).filter((t) => t && !EXCLUSIVE.has(t) && !GOODREADS_STATUS[t])
    .map((t) => t.slice(0, 30)).slice(0, MAX_TAGS)

// ---- Le fichier entier : reconnaît sa provenance d'après les colonnes ----
export function parseExport(text: string): ParsedFile | null {
  const table = parseCsv(text)
  if (table.length < 2) return null
  const header = table[0].map((h) => clean(h).toLowerCase())
  const col = (...names: string[]) => header.findIndex((h) => names.some((n) => h === n || h.startsWith(n)))
  const get = (row: string[], i: number) => (i >= 0 ? row[i] : undefined)
  const rows: ImportRow[] = []
  let skipped = 0

  if (header.includes('exclusive shelf')) {
    const c = {
      title: col('title'), author: col('author'), more: col('additional authors'), isbn13: col('isbn13'), isbn: col('isbn'),
      rating: col('my rating'), shelf: col('exclusive shelf'), shelves: col('bookshelves'), review: col('my review'),
      spoiler: col('spoiler'), read: col('date read'), added: col('date added'), owned: col('owned copies'),
    }
    for (const r of table.slice(1)) {
      const title = stripSeries(decodeEntities(clean(get(r, c.title))))
      if (!title) { skipped++; continue }
      const authors = [clean(get(r, c.author)), ...clean(get(r, c.more)).split(',').map((a) => a.trim())].filter(Boolean)
      const shelf = clean(get(r, c.shelf)).toLowerCase()
      const status = GOODREADS_STATUS[shelf] ?? 'to_read'
      const review = htmlToText(clean(get(r, c.review)))
      rows.push({
        title, authors: authors.slice(0, 3),
        isbn: cleanIsbn(get(r, c.isbn13)) ?? cleanIsbn(get(r, c.isbn)),
        status,
        rating: ratingOutOf10(get(r, c.rating)),
        review: review ? review.slice(0, 5000) : null,
        reviewSpoiler: clean(get(r, c.spoiler)).toLowerCase() === 'true',
        // Une étagère exclusive personnalisée (« favorites »…) devient une collection
        tags: [...new Set([...(GOODREADS_STATUS[shelf] || !shelf ? [] : [shelf]), ...tagsFrom(clean(get(r, c.shelves)))])].slice(0, MAX_TAGS),
        owned: Number(clean(get(r, c.owned))) > 0,
        finishedAt: status === 'read' ? parseDate(get(r, c.read)) : null,
        addedAt: parseDate(get(r, c.added)),
      })
    }
    return { source: 'goodreads', rows, skipped }
  }

  if (header.includes('titre') && header.some((h) => h.startsWith('statut'))) {
    const c = {
      title: col('titre'), author: col('auteur'), isbn: col('isbn'), status: col('statut'), rating: col('note'),
      // « Date d`entrée dans Babelio » (à ne pas confondre avec « Date de publication »)
      added: header.findIndex((h) => h.startsWith('date') && h.includes('entr')),
    }
    for (const r of table.slice(1)) {
      const title = decodeEntities(clean(get(r, c.title)))
      if (!title) { skipped++; continue }
      rows.push({
        title,
        authors: clean(get(r, c.author)) ? [babelioAuthor(clean(get(r, c.author)))] : [],
        isbn: cleanIsbn(get(r, c.isbn)),
        status: babelioStatus(get(r, c.status) ?? ''),
        rating: ratingOutOf10(get(r, c.rating)),
        review: null, reviewSpoiler: false, tags: [], owned: false,
        finishedAt: null,   // Babelio n'exporte pas la date de lecture
        addedAt: parseDate(get(r, c.added)),
      })
    }
    return { source: 'babelio', rows, skipped }
  }
  return null
}
