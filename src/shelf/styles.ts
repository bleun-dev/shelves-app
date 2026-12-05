// L'apparence de l'étagère, choisie par chacun : bois, fond, rangement, couleurs des tranches,
// une plaque avec un nom, et la place de chaque décoration.
// Les styles de base sont gratuits ; les plus travaillés s'achètent en marque-pages
// (price) une fois assez de livres lus (unlockAt), comme les décorations.

export type ShelfSettings = {
  wood: string
  wall: string
  order: ShelfOrder
  palette: Palette
  plaque: string
  plaqueStyle: PlaqueStyle   // l'allure de la plaque : laiton, bois gravé, ardoise…
  // Place de chaque décoration posée : « top » (sur le dessus du meuble) ou « étage@n »
  // (sur l'étage, après n livres), par exemple « 2025@3 ». Voir arrange.ts.
  spots: Record<string, string>
}

export const DEFAULT_SHELF: ShelfSettings = {
  wood: 'oak', wall: 'plain', order: 'year', palette: 'genre', plaque: '', plaqueStyle: 'brass', spots: {},
}
export const MAX_PLAQUE = 40

export type PlaqueStyle = 'brass' | 'wood' | 'slate' | 'ribbon' | 'paper' | 'neon'
export const PLAQUE_STYLES: { id: PlaqueStyle; label: string }[] = [
  { id: 'brass', label: 'Laiton' },
  { id: 'wood', label: 'Bois gravé' },
  { id: 'slate', label: 'Ardoise' },
  { id: 'ribbon', label: 'Ruban' },
  { id: 'paper', label: 'Étiquette' },
  { id: 'neon', label: 'Néon' },
]

type Paid = { price: number; unlockAt: number }
export type Wood = { id: string; label: string; wood: string; woodDark: string; back: string } & Partial<Paid>
export type Wall = { id: string; label: string; back?: string; pattern: string } & Partial<Paid>

export const WOODS: Wood[] = [
  { id: 'oak', label: 'Chêne', wood: '#a8784f', woodDark: '#7d5536', back: '#5c3f2b' },
  { id: 'birch', label: 'Bouleau', wood: '#d9b98c', woodDark: '#b8946a', back: '#8a6a4c' },
  { id: 'walnut', label: 'Noyer', wood: '#6e4a30', woodDark: '#4f3320', back: '#3a281c' },
  { id: 'sage', label: 'Sauge', wood: '#8fa98a', woodDark: '#6f8a6a', back: '#4d6450', price: 20, unlockAt: 3 },
  { id: 'blush', label: 'Rose poudré', wood: '#d8a3a3', woodDark: '#b67f80', back: '#7d5658', price: 20, unlockAt: 3 },
  { id: 'midnight', label: 'Bleu nuit', wood: '#3e4a6b', woodDark: '#2b3450', back: '#1f2638', price: 30, unlockAt: 10 },
]

// Petits motifs dessinés en SVG, encodés dans le CSS (aucune image à télécharger)
const svg = (w: number, h: number, body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`)}")`

export const WALLS: Wall[] = [
  { id: 'plain', label: 'Uni', pattern: 'none' },
  { id: 'stripes', label: 'Rayures', pattern: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.07) 0 12px, transparent 12px 24px)' },
  { id: 'dots', label: 'Pois', pattern: 'radial-gradient(rgba(255,255,255,0.13) 2px, transparent 2.5px) 0 0 / 18px 18px' },
  {
    id: 'flowers', label: 'Fleuri', price: 25, unlockAt: 5,
    pattern: svg(36, 36,
      "<g fill='#f6ecd8' opacity='0.22'><circle cx='9' cy='9' r='2.4'/><circle cx='9' cy='4.5' r='2.4'/><circle cx='9' cy='13.5' r='2.4'/><circle cx='4.5' cy='9' r='2.4'/><circle cx='13.5' cy='9' r='2.4'/></g>" +
      "<circle cx='9' cy='9' r='1.6' fill='#e2a94b' opacity='0.5'/><circle cx='27' cy='27' r='1.8' fill='#f6ecd8' opacity='0.18'/>",
    ),
  },
  {
    id: 'bricks', label: 'Briques', back: '#7a4636', price: 30, unlockAt: 8,
    pattern: svg(40, 20,
      "<g stroke='#000' stroke-opacity='0.22' stroke-width='1.5' fill='none'><path d='M0 0.75H40M0 10.75H40M20 0.75V10.75M10 10.75V20M30 10.75V20'/></g>",
    ),
  },
  {
    id: 'stars', label: 'Ciel étoilé', back: '#232a4a', price: 40, unlockAt: 12,
    pattern: svg(60, 60,
      "<g fill='#fff3c4'><circle cx='8' cy='12' r='1' opacity='0.8'/><circle cx='40' cy='6' r='0.8' opacity='0.6'/><circle cx='26' cy='34' r='1.2' opacity='0.9'/>" +
      "<circle cx='52' cy='44' r='0.8' opacity='0.7'/><circle cx='14' cy='52' r='0.7' opacity='0.5'/><path d='M46 22 l1 2.2 2.2 1 -2.2 1 -1 2.2 -1 -2.2 -2.2 -1 2.2 -1z' opacity='0.8'/></g>",
    ),
  },
]

export type ShelfOrder = 'year' | 'genre' | 'rating' | 'finished' | 'rainbow' | 'author'
// Les trois premiers rangent un étage par année, par genre ou par note ;
// les autres remplissent les étages à la suite.
export const ORDERS: { id: ShelfOrder; label: string }[] = [
  { id: 'year', label: 'Un étage par année' },
  { id: 'genre', label: 'Un étage par genre' },
  { id: 'rating', label: 'Un étage par note' },
  { id: 'finished', label: 'Ordre de lecture' },
  { id: 'rainbow', label: 'Arc-en-ciel' },
  { id: 'author', label: 'Par auteur' },
]

export type Palette = 'genre' | 'pastel' | 'vivid' | 'tonal'
export const PALETTES: { id: Palette; label: string; colors: string[] }[] = [
  { id: 'genre', label: 'Selon le genre', colors: ['#8a6bb8', '#4f86b0', '#df8fa6', '#3f6b55', '#e3b04b'] },
  { id: 'pastel', label: 'Pastel', colors: ['#c9b6e4', '#a9cbe3', '#f4c4d0', '#b7d6c0', '#f6dca0'] },
  { id: 'vivid', label: 'Vives', colors: ['#6a3fc1', '#1f73c2', '#e04677', '#1e8a5a', '#f0a020'] },
  { id: 'tonal', label: 'Ton sur ton', colors: ['#e9dcc4', '#c9a27a', '#a5806a', '#7f6a58', '#d8c3a0'] },
]

// Le style payant correspondant à un identifiant « style:… » rangé avec les décorations achetées
export const STYLE_PREFIX = 'style:'
export function paidStyle(ownedId: string): (Wood | Wall) | undefined {
  if (!ownedId.startsWith(STYLE_PREFIX)) return undefined
  const id = ownedId.slice(STYLE_PREFIX.length)
  return [...WOODS, ...WALLS].find((s) => s.id === id && s.price)
}

export const woodOf = (id: string) => WOODS.find((w) => w.id === id) ?? WOODS[0]
export const wallOf = (id: string) => WALLS.find((w) => w.id === id) ?? WALLS[0]

// Les variables CSS qui habillent la bibliothèque (voir .bookcase dans index.css)
export function bookcaseStyle(settings: ShelfSettings): React.CSSProperties {
  const wood = woodOf(settings.wood)
  const wall = wallOf(settings.wall)
  return {
    '--wood': wood.wood,
    '--wood-dark': wood.woodDark,
    '--back': wall.back ?? wood.back,
    '--wall': wall.pattern,
  } as React.CSSProperties
}
