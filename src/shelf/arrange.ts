import { GENRES } from '../books/genres'
import type { UserBook } from '../shelves/types'
import { hueOf, spineFor } from './spines'
import type { ShelfSettings } from './styles'
import { decorationOf } from './decorations'

// Un étage de la bibliothèque : une étiquette (2025, Fantasy, ★★★★★…) et ses livres.
// Un étage trop rempli passe simplement à la ligne : il continue sur la planche du dessous.
export type Floor = { key: string; label: string | null; books: UserBook[] }

const finishedAt = (e: UserBook) => e.finishedAt?.toMillis() ?? 0
const byDate = (a: UserBook, b: UserBook) => finishedAt(a) - finishedAt(b)
const lastName = (e: UserBook) => (e.authors[0] ?? '').trim().split(/\s+/).pop()?.toLowerCase() ?? ''

// Les paliers de l'étage « par note » (notes sur 10 : 9 = 4,5★)
const RATING_FLOORS = [
  { key: 'r5', label: '★★★★★', min: 9 },
  { key: 'r4', label: '★★★★', min: 7 },
  { key: 'r3', label: '★★★', min: 5 },
  { key: 'r1', label: 'Moins aimés', min: 1 },
]

function group(books: UserBook[], keyOf: (e: UserBook) => string, order: { key: string; label: string }[]): Floor[] {
  const map = new Map<string, UserBook[]>()
  for (const e of [...books].sort(byDate)) map.set(keyOf(e), [...(map.get(keyOf(e)) ?? []), e])
  return order.filter((o) => map.has(o.key)).map((o) => ({ key: o.key, label: o.label, books: map.get(o.key) ?? [] }))
}

// Répartit les livres lus en étages, selon le rangement choisi
export function buildFloors(read: UserBook[], settings: ShelfSettings): Floor[] {
  switch (settings.order) {
    case 'year': {
      // Un étage par année, la plus récente en haut
      const yearOf = (e: UserBook) => (e.finishedAt ? String(e.finishedAt.toDate().getFullYear()) : 'none')
      const years = [...new Set(read.map(yearOf))].filter((y) => y !== 'none').sort((a, b) => Number(b) - Number(a))
      return group(read, yearOf, [...years.map((y) => ({ key: y, label: y })), { key: 'none', label: 'Sans date' }])
    }
    case 'genre':
      return group(read, (e) => (GENRES.some((g) => g.id === e.genre) ? (e.genre as string) : 'other'),
        [...GENRES.map((g) => ({ key: g.id, label: g.label })), { key: 'other', label: 'Autres' }])
    case 'rating':
      return group(read, (e) => RATING_FLOORS.find((r) => (e.rating ?? 0) >= r.min)?.key ?? 'none',
        [...RATING_FLOORS, { key: 'none', label: 'Sans note' }])
    case 'rainbow': {
      const books = [...read].sort((a, b) =>
        hueOf(spineFor(a, settings.palette).color) - hueOf(spineFor(b, settings.palette).color) || byDate(a, b))
      return [{ key: 'all', label: null, books }]
    }
    case 'author':
      return [{ key: 'all', label: null, books: [...read].sort((a, b) => lastName(a).localeCompare(lastName(b), 'fr') || byDate(a, b)) }]
    default:
      return [{ key: 'all', label: null, books: [...read].sort(byDate) }]
  }
}

// ---- Où sont posées les décorations ----
// Une place s'écrit « top » (sur le dessus du meuble) ou « clé@n » : sur l'étage `clé`,
// après n livres. Une décoration sans place valable (son étage n'existe plus, par
// exemple après un changement de rangement) n'est pas affichée : elle retourne au tiroir.
export const TOP = 'top'
export const spotOf = (floorKey: string, index: number) => `${floorKey}@${index}`

export type Placement = {
  top: string[]                                   // décorations sur le dessus du meuble
  onFloor: Map<string, Map<number, string[]>>     // étage → (nombre de livres à gauche → décorations)
  hidden: string[]                                // posées mais sans place valable : à ranger
}

export function placeDecorations(floors: Floor[], decoIds: string[], spots: Record<string, unknown>): Placement {
  const placement: Placement = { top: [], onFloor: new Map(), hidden: [] }
  for (const id of decoIds) {
    const spot = spots[id]
    if (spot === TOP) {
      placement.top.push(id)
      continue
    }
    const at = typeof spot === 'string' ? spot.lastIndexOf('@') : -1
    const floor = at > 0 ? floors.find((f) => f.key === (spot as string).slice(0, at)) : undefined
    if (!floor) {
      placement.hidden.push(id)
      continue
    }
    const index = Math.min(floor.books.length, Math.max(0, Number((spot as string).slice(at + 1)) || 0))
    const slots = placement.onFloor.get(floor.key) ?? new Map<number, string[]>()
    slots.set(index, [...(slots.get(index) ?? []), id])
    placement.onFloor.set(floor.key, slots)
  }
  return placement
}

// Après un changement de rangement : les décorations dont l'étage a disparu
// retournent au tiroir (non posées, sans place), au lieu de s'entasser ailleurs.
export function tidyDecorations(
  read: UserBook[], settings: ShelfSettings, decorations: { id: string; placed: boolean }[],
) {
  const objects = decorations.filter((d) => d.placed && !decorationOf(d.id)?.hanging).map((d) => d.id)
  const { hidden } = placeDecorations(buildFloors(read, settings), objects, settings.spots)
  if (hidden.length === 0) return null
  const spots = Object.fromEntries(Object.entries(settings.spots).filter(([id]) => !hidden.includes(id)))
  return {
    shelf: { ...settings, spots },
    decorations: decorations.map((d) => (hidden.includes(d.id) ? { ...d, placed: false } : d)),
  }
}
