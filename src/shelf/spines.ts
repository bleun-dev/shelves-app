import { GENRES } from '../books/genres'
import type { UserBook } from '../shelves/types'
import type { Palette } from './styles'

// Couleur de la tranche selon le genre
export const GENRE_COLORS: Record<string, string> = {
  fantasy: '#8a6bb8',
  sf: '#4f86b0',
  romance: '#df8fa6',
  policier: '#3f6b55',
  thriller: '#4a4a52',
  historique: '#9a6b42',
  horreur: '#8e3a3a',
  ya: '#e3b04b',
  manga: '#e87b62',
  romantasy: '#b0609a',
  cosy: '#d39a5a',
}
// Couleurs « au hasard » (mais toujours les mêmes pour un livre) quand le genre est inconnu
const NEUTRALS = ['#c9a27a', '#b9806a', '#7f9a7a', '#a5917a', '#c4875e', '#8c8fa8', '#b5a46a']

// Les autres palettes : chaque genre garde sa couleur, dans une autre gamme
const PASTEL: Record<string, string> = {
  fantasy: '#c9b6e4', sf: '#a9cbe3', romance: '#f4c4d0', policier: '#b7d6c0', thriller: '#c3c3cc',
  historique: '#dcc1a3', horreur: '#e0a9a9', ya: '#f6dca0', manga: '#f6bfae',
  romantasy: '#e3b6d6', cosy: '#f1d2a8',
}
const PASTEL_NEUTRALS = ['#efe0c9', '#e7cfc4', '#cfdcc9', '#dcd3c4', '#d6d7e6', '#e9e1b8']
const VIVID: Record<string, string> = {
  fantasy: '#6a3fc1', sf: '#1f73c2', romance: '#e04677', policier: '#1e8a5a', thriller: '#2f2f3a',
  historique: '#a85a1e', horreur: '#b3202a', ya: '#f0a020', manga: '#ff6240',
  romantasy: '#b3268f', cosy: '#e0862a',
}
const VIVID_NEUTRALS = ['#e86a3a', '#2a9d8f', '#e9c46a', '#5c6bc0', '#d1495b', '#00798c']
// Ton sur ton : des crèmes, cuirs et bruns, au hasard pour chaque livre
const TONAL = ['#e9dcc4', '#c9a27a', '#a5806a', '#7f6a58', '#d8c3a0', '#b89470', '#94765c', '#efe5d2']

function colorFor(genre: string | null | undefined, h: number, palette: Palette) {
  switch (palette) {
    case 'tonal':
      return TONAL[h % TONAL.length]
    case 'pastel':
      return (genre && PASTEL[genre]) || PASTEL_NEUTRALS[h % PASTEL_NEUTRALS.length]
    case 'vivid':
      return (genre && VIVID[genre]) || VIVID_NEUTRALS[h % VIVID_NEUTRALS.length]
    default:
      return (genre && GENRE_COLORS[genre]) || NEUTRALS[h % NEUTRALS.length]
  }
}

function hash(text: string) {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0
  return Math.abs(h)
}

export type Spine = {
  color: string
  width: number       // px : plus épais pour les gros livres
  height: number      // px
  gold: boolean       // noté 4,5★ ou plus : lettrage doré
  pattern: 0 | 1 | 2  // petit motif décoratif sur la tranche
  genreLabel: string | null
}

// L'apparence d'un livre sur l'étagère. Les dimensions viennent du nombre de pages quand
// on le connaît ; sinon elles sont tirées du workId, pour rester stables.
export function spineFor(
  entry: Pick<UserBook, 'workId' | 'genre' | 'rating' | 'progress'>,
  palette: Palette = 'genre',
): Spine {
  const h = hash(entry.workId)
  // En mode % (liseuse), le nombre de pages est inconnu : épaisseur au hasard
  const pages = entry.progress?.unit === 'percent' ? null : entry.progress?.total ?? null
  const width = pages ? Math.min(30, Math.max(14, 12 + pages / 40)) : 15 + (h % 9)
  const height = pages ? Math.min(104, Math.max(74, 70 + pages / 18)) : 76 + ((h >> 3) % 26)
  return {
    color: colorFor(entry.genre, h, palette),
    width: Math.round(width),
    height: Math.round(height),
    gold: (entry.rating ?? 0) >= 9,
    pattern: (h % 3) as 0 | 1 | 2,
    genreLabel: GENRES.find((g) => g.id === entry.genre)?.label ?? null,
  }
}

// La teinte d'une couleur (0–360), pour ranger l'étagère en arc-en-ciel.
// Les couleurs presque grises vont à la fin, des plus claires aux plus foncées.
export function hueOf(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  if (d < 0.08) return 400 + (1 - max) * 100
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return (h * 60 + 360) % 360
}
