// Les décorations de l'étagère, en petites illustrations vectorielles, rangées par familles.
// unlockAt = nombre de livres lus pour la débloquer ; price = coût en marque-pages.
// Chaque objet a des variantes de couleur (gratuites une fois l'objet acheté).
// Chaque dessin tient dans 40 × 40 et repose en bas (y = 40), comme posé sur la planche.

export type Colors = { main: string; second: string; accent: string }
export type Variant = { id: string; label: string } & Partial<Colors>

export type Family = 'plants' | 'lights' | 'animals' | 'objects' | 'genres' | 'season' | 'personal'
export const FAMILIES: { id: Family; label: string }[] = [
  { id: 'plants', label: 'Plantes' },
  { id: 'lights', label: 'Lumières' },
  { id: 'animals', label: 'Animaux' },
  { id: 'objects', label: 'Objets' },
  { id: 'genres', label: 'Clins d’œil' },
  { id: 'season', label: 'Saison' },
  { id: 'personal', label: 'Perso' },
]

// Ce qu'un objet « perso » affiche : l'emoji du cadre, la couverture de la vitrine,
// les couleurs des livres de la pile
export type Extra = { emoji?: string; quote?: boolean; coverUrl?: string | null; spines?: string[] }

export type Decoration = {
  id: string
  name: string
  family: Family
  unlockAt: number
  price: number
  colors: Colors
  variants: Variant[]          // la première = l'apparence par défaut
  season?: [number, number]    // mois (0 = janvier) où on peut l'acheter ; plusieurs années de suite
  scale?: number               // un peu plus grand sur l'étagère (vitrine)
  hanging?: boolean            // suspendu en haut du meuble (guirlande) : pas d'emplacement à choisir
  art: (c: Colors, extra: Extra) => React.ReactNode
}

const W = { wood: '#9a6b42', woodDark: '#6f4a2c', cream: '#f6ecd8', terracotta: '#c8674b', leaf: '#6f9b5a',
  leafDark: '#4f7a45', honey: '#e2a94b', flame: '#f4b24d', blue: '#7fb3d0', grey: '#8c8f99', pink: '#e99bb0', glass: '#dfe9ee' }

const pot = (c: string) => <path d="M12 40 L14 29 H26 L28 40 Z" fill={c} />
const star = (x: number, y: number, fill: string, k = 0) => (
  <path key={`${x}-${y}-${k}`} className="twinkle" d={`M${x} ${y - 2.5} l0.8 1.7 1.7 0.8 -1.7 0.8 -0.8 1.7 -0.8 -1.7 -1.7 -0.8 1.7 -0.8z`} fill={fill} />
)

export const DECORATIONS: Decoration[] = [
  // ---------- Plantes ----------
  { id: 'cactus', name: 'Mini cactus', family: 'plants', unlockAt: 3, price: 10,
    colors: { main: W.terracotta, second: W.leaf, accent: W.pink },
    variants: [{ id: 'terracotta', label: 'Terre cuite' }, { id: 'sage', label: 'Sauge', main: '#8fa98a' }, { id: 'blue', label: 'Bleu', main: '#6f9cc0', accent: '#f2c35b' }],
    art: (c) => (
      <>
        <path d="M13 40 L15 30 H25 L27 40 Z" fill={c.main} />
        <rect x="17" y="16" width="6" height="15" rx="3" fill={c.second} />
        <path d="M17 24 H14 A2 2 0 0 1 12 22 V19 A1.5 1.5 0 0 1 15 19 V21 H17" fill={c.second} />
        <circle cx="20" cy="15" r="2" fill={c.accent} />
      </>
    ) },
  { id: 'plant', name: 'Plante en pot', family: 'plants', unlockAt: 10, price: 30,
    colors: { main: W.terracotta, second: W.leaf, accent: W.leafDark },
    variants: [{ id: 'terracotta', label: 'Terre cuite' }, { id: 'cream', label: 'Crème', main: '#efe3cc' }, { id: 'night', label: 'Bleu nuit', main: '#3e4a6b' }],
    art: (c) => (
      <>
        <path d="M11 40 L13 28 H27 L29 40 Z" fill={c.main} />
        <rect x="12" y="26" width="16" height="4" rx="1" fill={c.main} opacity="0.8" />
        <ellipse cx="14" cy="17" rx="7" ry="3.5" fill={c.second} transform="rotate(-35 14 17)" />
        <ellipse cx="26" cy="15" rx="7" ry="3.5" fill={c.accent} transform="rotate(35 26 15)" />
        <ellipse cx="20" cy="10" rx="3.5" ry="8" fill={c.second} />
      </>
    ) },
  { id: 'bouquet', name: 'Bouquet', family: 'plants', unlockAt: 6, price: 25,
    colors: { main: W.blue, second: W.leaf, accent: W.pink },
    variants: [{ id: 'roses', label: 'Roses' }, { id: 'sun', label: 'Soleil', accent: '#f2c35b', main: W.terracotta }, { id: 'lavender', label: 'Lavande', accent: '#a58ad1', main: W.cream }],
    art: (c) => (
      <>
        <path d="M20 26 L14 12 M20 26 L20 10 M20 26 L26 13" stroke={c.second} strokeWidth="1.5" />
        {[[14, 11], [20, 8], [26, 12], [17, 15], [23, 15]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.2" fill={c.accent} />)}
        <path d="M15 24 H25 L24 40 H16 Z" fill={c.main} />
      </>
    ) },

  // ---------- Lumières ----------
  { id: 'candle', name: 'Bougie', family: 'lights', unlockAt: 5, price: 20,
    colors: { main: W.cream, second: W.woodDark, accent: W.flame },
    variants: [{ id: 'cream', label: 'Crème' }, { id: 'pink', label: 'Rose', main: '#f2c4cf' }, { id: 'sage', label: 'Sauge', main: '#b8cdb0' }],
    art: (c) => (
      <>
        <ellipse cx="20" cy="38" rx="9" ry="2.5" fill={c.second} />
        <rect x="15" y="20" width="10" height="18" rx="2" fill={c.main} />
        <path d="M20 20 V17" stroke={c.second} strokeWidth="1" />
        <path className="flame" d="M20 6 C23 10 23 14 20 16 C17 14 17 10 20 6 Z" fill={c.accent} />
      </>
    ) },
  { id: 'lamp', name: 'Lampe de lecture', family: 'lights', unlockAt: 15, price: 45,
    colors: { main: W.honey, second: W.woodDark, accent: W.flame },
    variants: [{ id: 'honey', label: 'Miel' }, { id: 'green', label: 'Vert', main: '#5f8f6b' }, { id: 'pink', label: 'Rose', main: '#e7a1b4' }],
    art: (c) => (
      <>
        <ellipse cx="20" cy="38.5" rx="8" ry="2" fill={c.second} />
        <path d="M20 38 V18" stroke={c.second} strokeWidth="2" />
        <path d="M10 18 L14 6 H26 L30 18 Z" fill={c.main} />
        <ellipse className="glow" cx="20" cy="22" rx="12" ry="5" fill={c.accent} opacity="0.25" />
      </>
    ) },
  { id: 'lantern', name: 'Lanterne', family: 'lights', unlockAt: 18, price: 40,
    colors: { main: '#b08a4a', second: W.glass, accent: W.flame },
    variants: [{ id: 'brass', label: 'Laiton' }, { id: 'black', label: 'Noire', main: '#3b3437' }, { id: 'green', label: 'Verte', main: '#4f7a5f' }],
    art: (c) => (
      <>
        <path d="M16 8 A4 4 0 0 1 24 8" stroke={c.main} strokeWidth="1.6" fill="none" />
        <path d="M13 12 H27 L25 9 H15 Z" fill={c.main} />
        <rect x="14" y="12" width="12" height="22" fill={c.second} opacity="0.7" />
        <path className="flame" d="M20 18 C22 21 22 24 20 26 C18 24 18 21 20 18 Z" fill={c.accent} />
        <path d="M14 12 V34 M26 12 V34 M20 12 V16" stroke={c.main} strokeWidth="1.4" />
        <rect x="12" y="34" width="16" height="6" rx="1" fill={c.main} />
      </>
    ) },
  { id: 'garland', name: 'Guirlande lumineuse', family: 'lights', unlockAt: 50, price: 100, hanging: true,
    colors: { main: W.honey, second: W.pink, accent: W.blue },
    variants: [{ id: 'party', label: 'Multicolore' }, { id: 'warm', label: 'Chaude', second: W.flame, accent: W.honey }, { id: 'white', label: 'Blanche', main: '#fff6dc', second: '#fff6dc', accent: '#fff6dc' }],
    art: (c) => (
      <>
        <path d="M2 10 Q20 26 38 10" stroke={W.woodDark} strokeWidth="1" fill="none" />
        {[[7, 14.5, c.main], [14, 18.5, c.second], [20, 19.5, c.main], [26, 18.5, c.accent], [33, 14.5, c.main]].map(([x, y, col]) => (
          <circle key={`${x}`} className="twinkle" cx={x as number} cy={(y as number) + 2} r="2.2" fill={col as string} />
        ))}
      </>
    ) },

  // ---------- Animaux ----------
  { id: 'cat', name: 'Chat endormi', family: 'animals', unlockAt: 20, price: 60,
    colors: { main: '#e0a466', second: '#c98a4e', accent: W.woodDark },
    variants: [{ id: 'ginger', label: 'Roux' }, { id: 'black', label: 'Noir', main: '#3a3236', second: '#2a2427', accent: '#f2c35b' },
      { id: 'tabby', label: 'Tigré', main: '#9a9a9a', second: '#6d6d6d' }, { id: 'cream', label: 'Crème', main: '#efe0c4', second: '#d9c3a0' }],
    art: (c) => (
      <>
        <ellipse cx="20" cy="33" rx="15" ry="7" fill={c.main} />
        <circle cx="9" cy="30" r="6" fill={c.main} />
        <path d="M5 27 L5 22 L9 25 Z M11 25 L13 21 L14 26 Z" fill={c.main} />
        <path d="M6.5 30 q1 1 2 0 M10 30 q1 1 2 0" stroke={c.accent} strokeWidth="0.9" fill="none" />
        <path d="M33 34 C38 33 37 27 33 28" stroke={c.main} strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M17 29 q3 2 6 0 M23 31 q3 2 6 0" stroke={c.second} strokeWidth="1.2" fill="none" />
        <text className="zzz" x="15" y="18" fontSize="7" fill={W.grey}>z</text>
      </>
    ) },
  { id: 'owl', name: 'Hibou', family: 'animals', unlockAt: 12, price: 35,
    colors: { main: '#9a6b42', second: '#e9d3b0', accent: W.honey },
    variants: [{ id: 'brown', label: 'Brun' }, { id: 'snow', label: 'Neige', main: '#e9e6e0', second: '#ffffff' }, { id: 'grey', label: 'Gris', main: '#7d7f88', second: '#c9cad0' }],
    art: (c) => (
      <>
        <path d="M11 40 C9 26 12 14 20 14 C28 14 31 26 29 40 Z" fill={c.main} />
        <path d="M12 16 L13 10 L17 14 Z M28 16 L27 10 L23 14 Z" fill={c.main} />
        <ellipse cx="20" cy="31" rx="6" ry="7" fill={c.second} />
        <circle cx="16" cy="21" r="4" fill="#fff" /><circle cx="24" cy="21" r="4" fill="#fff" />
        <circle cx="16" cy="21" r="2" fill="#2b1e16" /><circle cx="24" cy="21" r="2" fill="#2b1e16" />
        <path d="M19 24 L21 24 L20 26.5 Z" fill={c.accent} />
      </>
    ) },
  { id: 'bird', name: 'Petit oiseau', family: 'animals', unlockAt: 4, price: 15,
    colors: { main: '#6f9cc0', second: '#f6ecd8', accent: W.honey },
    variants: [{ id: 'blue', label: 'Mésange' }, { id: 'robin', label: 'Rouge-gorge', main: '#8a6a52', second: '#e07a4f' }, { id: 'canary', label: 'Canari', main: '#f2c35b', second: '#fbe7a6', accent: '#e07a4f' }],
    art: (c) => (
      <>
        <path d="M14 40 V36 M22 40 V36" stroke={W.woodDark} strokeWidth="1.2" />
        <ellipse cx="18" cy="30" rx="9" ry="7" fill={c.main} />
        <ellipse cx="17" cy="32" rx="5" ry="4" fill={c.second} />
        <circle cx="25" cy="23" r="5" fill={c.main} />
        <circle cx="26.5" cy="22" r="1" fill="#2b1e16" />
        <path d="M30 23 L33 24 L30 25 Z" fill={c.accent} />
        <path d="M9 28 L4 25 L8 31 Z" fill={c.main} />
      </>
    ) },

  // ---------- Objets ----------
  { id: 'tea', name: 'Tasse de thé', family: 'objects', unlockAt: 12, price: 35,
    colors: { main: W.blue, second: W.cream, accent: W.grey },
    variants: [{ id: 'blue', label: 'Bleue' }, { id: 'pink', label: 'Rose', main: '#e7a1b4' }, { id: 'yellow', label: 'Jaune', main: '#f2c35b' }],
    art: (c) => (
      <>
        <ellipse cx="20" cy="38.5" rx="12" ry="2" fill={c.second} opacity="0.8" />
        <path d="M11 24 H27 V31 A8 7 0 0 1 11 31 Z" fill={c.main} />
        <path d="M27 26 A4 4 0 0 1 27 33" stroke={c.main} strokeWidth="2.5" fill="none" />
        <path className="steam" d="M16 20 C14 17 18 15 16 12 M22 20 C20 17 24 15 22 12" stroke={c.accent} strokeWidth="1.4" fill="none" strokeLinecap="round" opacity="0.7" />
      </>
    ) },
  { id: 'hourglass', name: 'Sablier', family: 'objects', unlockAt: 25, price: 50,
    colors: { main: W.wood, second: W.glass, accent: W.honey },
    variants: [{ id: 'gold', label: 'Sable doré' }, { id: 'pink', label: 'Sable rose', accent: W.pink }, { id: 'blue', label: 'Sable bleu', accent: '#6f9cc0' }],
    art: (c) => (
      <>
        <rect x="11" y="6" width="18" height="3" rx="1" fill={c.main} />
        <rect x="11" y="37" width="18" height="3" rx="1" fill={c.main} />
        <path d="M14 9 H26 C26 17 21 19 21 23 C21 27 26 29 26 37 H14 C14 29 19 27 19 23 C19 19 14 17 14 9 Z" fill={c.second} opacity="0.9" />
        <path d="M16 33 Q20 29 24 33 V36 H16 Z M18 14 H22 L20 18 Z" fill={c.accent} />
      </>
    ) },
  { id: 'globe', name: 'Globe terrestre', family: 'objects', unlockAt: 30, price: 70,
    colors: { main: W.blue, second: W.leaf, accent: W.honey },
    variants: [{ id: 'classic', label: 'Classique' }, { id: 'antique', label: 'Ancien', main: '#d9c3a0', second: '#a5806a' }, { id: 'night', label: 'Nuit', main: '#2b3450', second: '#e2a94b' }],
    art: (c) => (
      <>
        <path d="M14 39 H26 L23 35 H17 Z" fill={W.woodDark} />
        <path d="M20 35 V30" stroke={W.woodDark} strokeWidth="2" />
        <circle cx="20" cy="18" r="12" fill={c.main} />
        <path d="M13 14 q4-4 8 0 t5 4 q-3 4-7 2 t-6-6z M18 25 q3-1 5 2 q-3 2-5-2z" fill={c.second} />
        <path d="M8 18 A12 12 0 0 0 32 18" stroke={c.accent} strokeWidth="1.2" fill="none" />
      </>
    ) },
  { id: 'jar', name: "Bocal d'étoiles", family: 'objects', unlockAt: 40, price: 80,
    colors: { main: W.wood, second: W.glass, accent: W.honey },
    variants: [{ id: 'gold', label: 'Étoiles dorées' }, { id: 'pink', label: 'Étoiles roses', accent: W.pink }, { id: 'blue', label: 'Étoiles bleues', accent: '#8fc3e8' }],
    art: (c) => (
      <>
        <rect x="13" y="8" width="14" height="4" rx="1" fill={c.main} />
        <rect x="11" y="12" width="18" height="27" rx="5" fill={c.second} opacity="0.75" />
        {[[16, 20], [23, 18], [19, 27], [24, 32], [15, 33]].map(([x, y]) => star(x, y, c.accent))}
      </>
    ) },
  { id: 'camera', name: 'Appareil photo', family: 'objects', unlockAt: 8, price: 30,
    colors: { main: '#3b3437', second: '#c9cad0', accent: '#6f9cc0' },
    variants: [{ id: 'black', label: 'Noir' }, { id: 'mint', label: 'Menthe', main: '#8fc4ae' }, { id: 'pink', label: 'Rose', main: '#e7a1b4' }],
    art: (c) => (
      <>
        <rect x="6" y="20" width="28" height="19" rx="3" fill={c.main} />
        <rect x="6" y="24" width="28" height="4" fill={c.second} opacity="0.6" />
        <rect x="9" y="17" width="7" height="4" rx="1" fill={c.main} />
        <circle cx="21" cy="30" r="7" fill={c.second} />
        <circle cx="21" cy="30" r="4.5" fill={c.accent} />
        <circle cx="19.5" cy="28.5" r="1.2" fill="#fff" opacity="0.8" />
      </>
    ) },
  { id: 'clock', name: 'Réveil', family: 'objects', unlockAt: 14, price: 35,
    colors: { main: '#c8674b', second: '#fffaf1', accent: '#2b1e16' },
    variants: [{ id: 'red', label: 'Rouge' }, { id: 'mint', label: 'Menthe', main: '#8fc4ae' }, { id: 'yellow', label: 'Jaune', main: '#f2c35b' }],
    art: (c) => (
      <>
        <path d="M11 40 L14 35 M29 40 L26 35" stroke={c.main} strokeWidth="2" />
        <circle cx="12" cy="11" r="4" fill={c.main} /><circle cx="28" cy="11" r="4" fill={c.main} />
        <circle cx="20" cy="24" r="12" fill={c.main} />
        <circle cx="20" cy="24" r="9" fill={c.second} />
        <path d="M20 24 V18 M20 24 L24 26" stroke={c.accent} strokeWidth="1.5" strokeLinecap="round" />
      </>
    ) },

  // ---------- Clins d'œil aux genres ----------
  { id: 'sword', name: 'Épée (fantasy)', family: 'genres', unlockAt: 7, price: 30,
    colors: { main: '#c9cad0', second: '#e2a94b', accent: W.woodDark },
    variants: [{ id: 'silver', label: 'Argent' }, { id: 'gold', label: 'Or', main: '#f2d48a' }, { id: 'elf', label: 'Elfique', main: '#bfe3d6', second: '#8fc4ae' }],
    art: (c) => (
      <>
        <path d="M14 40 H26 L24 36 H16 Z" fill={c.accent} />
        <path d="M18.5 36 V8 L20 4 L21.5 8 V36 Z" fill={c.main} />
        <rect x="14" y="30" width="12" height="2.5" rx="1" fill={c.second} />
        <rect x="19" y="32" width="2" height="4" fill={c.accent} />
      </>
    ) },
  { id: 'rocket', name: 'Fusée (SF)', family: 'genres', unlockAt: 7, price: 30,
    colors: { main: '#e9e6e0', second: '#c8674b', accent: '#6f9cc0' },
    variants: [{ id: 'classic', label: 'Classique' }, { id: 'retro', label: 'Rétro', main: '#f2c35b', second: '#3e4a6b' }, { id: 'mint', label: 'Menthe', main: '#bfe3d6', second: '#e7a1b4' }],
    art: (c) => (
      <>
        <path d="M20 3 C27 9 27 22 25 32 H15 C13 22 13 9 20 3 Z" fill={c.main} />
        <path d="M15 24 L9 34 L15 32 Z M25 24 L31 34 L25 32 Z" fill={c.second} />
        <circle cx="20" cy="16" r="3.5" fill={c.accent} stroke={c.second} strokeWidth="1" />
        <path className="flame" d="M17 33 L20 40 L23 33 Z" fill={W.flame} />
      </>
    ) },
  { id: 'magnifier', name: 'Loupe (polar)', family: 'genres', unlockAt: 7, price: 30,
    colors: { main: W.woodDark, second: W.glass, accent: W.cream },
    variants: [{ id: 'wood', label: 'Bois' }, { id: 'brass', label: 'Laiton', main: '#b08a4a' }, { id: 'black', label: 'Noire', main: '#3b3437' }],
    art: (c) => (
      <>
        <rect x="5" y="33" width="22" height="6" rx="1" fill={c.accent} transform="rotate(-4 16 36)" />
        <path d="M8 35 H22 M8 37 H18" stroke={W.grey} strokeWidth="0.8" />
        <path d="M24 28 L33 38" stroke={c.main} strokeWidth="4" strokeLinecap="round" />
        <circle cx="19" cy="21" r="8" fill={c.second} opacity="0.8" stroke={c.main} strokeWidth="2.5" />
      </>
    ) },
  { id: 'heartbox', name: 'Boîte cœur (romance)', family: 'genres', unlockAt: 7, price: 30,
    colors: { main: '#e7a1b4', second: '#c8674b', accent: '#fffaf1' },
    variants: [{ id: 'pink', label: 'Rose' }, { id: 'red', label: 'Rouge', main: '#d9536a', second: '#9e2f45' }, { id: 'lilac', label: 'Lilas', main: '#c9b6e4', second: '#8a6bb8' }],
    art: (c) => (
      <>
        <path d="M20 39 C8 30 6 22 10 17 C13 13 18 14 20 18 C22 14 27 13 30 17 C34 22 32 30 20 39 Z" fill={c.main} />
        <path d="M20 18 V39" stroke={c.second} strokeWidth="1.5" />
        <path d="M17 13 Q20 9 20 15 Q20 9 23 13" stroke={c.second} strokeWidth="1.6" fill="none" />
        <circle cx="14" cy="21" r="1.5" fill={c.accent} opacity="0.7" />
      </>
    ) },
  { id: 'skull', name: 'Crâne (horreur)', family: 'genres', unlockAt: 7, price: 30,
    colors: { main: '#efe5d2', second: '#2b1e16', accent: W.cream },
    variants: [{ id: 'bone', label: 'Os' }, { id: 'obsidian', label: 'Obsidienne', main: '#3b3437', second: '#c8674b' }, { id: 'candy', label: 'Calavera', main: '#f6ecd8', second: '#d9536a' }],
    art: (c) => (
      <>
        <path d="M9 22 C9 12 14 8 20 8 C26 8 31 12 31 22 C31 27 28 29 27 30 V36 H13 V30 C12 29 9 27 9 22 Z" fill={c.main} />
        <ellipse cx="15.5" cy="22" rx="3.2" ry="3.6" fill={c.second} />
        <ellipse cx="24.5" cy="22" rx="3.2" ry="3.6" fill={c.second} />
        <path d="M20 26 L18.5 29 H21.5 Z" fill={c.second} />
        <path d="M16 33 V36 M20 33 V36 M24 33 V36" stroke={c.second} strokeWidth="1" />
        <rect x="11" y="36" width="18" height="4" rx="1" fill={W.woodDark} />
      </>
    ) },
  { id: 'quill', name: 'Plume et encrier (historique)', family: 'genres', unlockAt: 7, price: 30,
    colors: { main: '#fffaf1', second: '#2b3450', accent: W.honey },
    variants: [{ id: 'white', label: 'Plume blanche' }, { id: 'red', label: 'Plume rouge', main: '#d9536a' }, { id: 'peacock', label: 'Paon', main: '#3f8f8a' }],
    art: (c) => (
      <>
        <path d="M12 40 C11 34 13 30 18 30 C23 30 25 34 24 40 Z" fill={c.second} />
        <rect x="14" y="27" width="8" height="4" rx="1" fill={c.second} />
        <path d="M19 28 C22 18 28 9 34 4 C33 12 28 21 20 28 Z" fill={c.main} stroke={W.grey} strokeWidth="0.6" />
        <path d="M20 28 L31 8" stroke={c.accent} strokeWidth="0.8" />
      </>
    ) },

  // ---------- Saison ----------
  { id: 'pumpkin', name: 'Citrouille', family: 'season', unlockAt: 0, price: 20, season: [9, 10],
    colors: { main: '#e98a3b', second: '#c76a25', accent: W.leafDark },
    variants: [{ id: 'orange', label: 'Orange' }, { id: 'white', label: 'Blanche', main: '#f1ebdd', second: '#d8cfbd' }, { id: 'green', label: 'Verte', main: '#8aa66a', second: '#6b8650' }],
    art: (c) => (
      <>
        <ellipse cx="20" cy="30" rx="14" ry="10" fill={c.main} />
        <ellipse cx="20" cy="30" rx="6" ry="10" fill={c.second} opacity="0.5" />
        <path d="M20 21 C20 16 22 14 24 13" stroke={c.accent} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M22 17 C26 14 29 17 27 19" stroke={c.accent} strokeWidth="1" fill="none" />
      </>
    ) },
  { id: 'tree', name: 'Petit sapin', family: 'season', unlockAt: 0, price: 25, season: [11, 0],
    colors: { main: '#3f6b55', second: '#c8674b', accent: '#f2c35b' },
    variants: [{ id: 'classic', label: 'Classique' }, { id: 'frost', label: 'Givré', main: '#9fc3b8', second: '#6f9cc0' }, { id: 'gold', label: 'Doré', second: '#f2c35b', accent: '#fffaf1' }],
    art: (c) => (
      <>
        <rect x="17" y="34" width="6" height="6" fill={W.woodDark} />
        <path d="M20 6 L31 34 H9 Z" fill={c.main} />
        <circle cx="16" cy="26" r="1.8" fill={c.second} /><circle cx="24" cy="22" r="1.8" fill={c.second} /><circle cx="21" cy="30" r="1.8" fill={c.second} />
        {star(20, 6, c.accent)}
      </>
    ) },
  { id: 'sunflower', name: 'Tournesol', family: 'season', unlockAt: 0, price: 20, season: [5, 7],
    colors: { main: W.terracotta, second: '#f2c35b', accent: '#6f4a2c' },
    variants: [{ id: 'terracotta', label: 'Terre cuite' }, { id: 'blue', label: 'Pot bleu', main: '#6f9cc0' }, { id: 'cream', label: 'Pot crème', main: '#efe3cc' }],
    art: (c) => (
      <>
        <path d="M20 30 V14" stroke={W.leaf} strokeWidth="2" />
        <ellipse cx="15" cy="24" rx="4" ry="2" fill={W.leaf} transform="rotate(-30 15 24)" />
        {Array.from({ length: 10 }, (_, i) => (
          <ellipse key={i} cx="20" cy="5" rx="2" ry="4" fill={c.second} transform={`rotate(${i * 36} 20 11)`} />
        ))}
        <circle cx="20" cy="11" r="4" fill={c.accent} />
        {pot(c.main)}
      </>
    ) },
  { id: 'sakura', name: 'Branche de cerisier', family: 'season', unlockAt: 0, price: 20, season: [2, 4],
    colors: { main: '#efe3cc', second: '#f4c4d0', accent: '#8a6a52' },
    variants: [{ id: 'cream', label: 'Vase crème' }, { id: 'blue', label: 'Vase bleu', main: '#6f9cc0' }, { id: 'black', label: 'Vase noir', main: '#3b3437' }],
    art: (c) => (
      <>
        <path d="M20 28 C18 18 12 12 8 6 M19 20 C23 15 28 12 33 10" stroke={c.accent} strokeWidth="1.4" fill="none" />
        {[[8, 7], [12, 12], [15, 17], [25, 13], [31, 10], [22, 16]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.4" fill={c.second} />)}
        <path d="M15 27 H25 C26 33 24 38 22 40 H18 C16 38 14 33 15 27 Z" fill={c.main} />
      </>
    ) },

  // ---------- Perso : liés à tes lectures ----------
  { id: 'frame', name: 'Cadre', family: 'personal', unlockAt: 8, price: 25,
    colors: { main: W.wood, second: '#dfe9ee', accent: W.pink },
    variants: [{ id: 'wood', label: 'Bois' }, { id: 'gold', label: 'Doré', main: '#d9a94b' }, { id: 'white', label: 'Blanc', main: '#f3efe6' }],
    art: (c, extra) => (
      <>
        <rect x="9" y="12" width="22" height="27" rx="2" fill={c.main} />
        <rect x="12" y="15" width="16" height="21" fill={extra.quote ? '#fffaf1' : c.second} />
        {extra.quote ? (
          <>
            <text x="20" y="25" textAnchor="middle" fontSize="11" fontFamily="Georgia, serif" fill={W.woodDark}>❝</text>
            <path d="M15 29 H25 M15 32 H22" stroke={W.grey} strokeWidth="0.8" />
          </>
        ) : extra.emoji ? (
          <text x="20" y="30.5" textAnchor="middle" fontSize="12">{extra.emoji}</text>
        ) : (
          <path d="M20 31 s-5-3-5-6.5a2.6 2.6 0 0 1 5-1.2 2.6 2.6 0 0 1 5 1.2C25 28 20 31 20 31z" fill={c.accent} />
        )}
      </>
    ) },
  { id: 'showcase', name: 'Livre en vitrine', family: 'personal', unlockAt: 5, price: 30, scale: 1.35,
    colors: { main: W.woodDark, second: '#c9a27a', accent: W.cream },
    variants: [{ id: 'wood', label: 'Support bois' }, { id: 'gold', label: 'Support doré', main: '#b08a4a' }, { id: 'white', label: 'Support blanc', main: '#e9e3d8' }],
    art: (c, extra) => (
      <>
        <rect x="11" y="6" width="18" height="27" rx="1.5" fill={c.second} />
        {extra.coverUrl && <image href={extra.coverUrl} x="11" y="6" width="18" height="27" preserveAspectRatio="xMidYMid slice" />}
        <rect x="11" y="6" width="18" height="27" rx="1.5" fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="0.6" />
        <path d="M8 40 L13 31 H27 L32 40 Z" fill={c.main} />
      </>
    ) },
  { id: 'stack', name: 'Pile de livres couchés', family: 'personal', unlockAt: 10, price: 25,
    colors: { main: '#8a6bb8', second: '#4f86b0', accent: '#df8fa6' },
    variants: [{ id: 'favorites', label: 'Tes coups de cœur' }, { id: 'recent', label: 'Tes dernières lectures' }],
    art: (c, extra) => {
      const colors = extra.spines?.length ? extra.spines : [c.main, c.second, c.accent, '#e3b04b']
      return (
        <>
          {colors.slice(0, 4).map((col, i) => (
            <g key={i}>
              <rect x={5 + (i % 2) * 2 - (i === 2 ? 1 : 0)} y={34 - i * 7} width={30 - (i % 3) * 2} height="6" rx="1" fill={col} />
              <rect x={7 + (i % 2) * 2} y={36 - i * 7} width={24 - (i % 3) * 2} height="1" fill="#fff" opacity="0.35" />
            </g>
          ))}
        </>
      )
    } },
  { id: 'laurel', name: 'Couronne de lectrice', family: 'personal', unlockAt: 100, price: 150,
    colors: { main: W.leaf, second: W.leafDark, accent: W.honey },
    variants: [{ id: 'green', label: 'Laurier' }, { id: 'gold', label: 'Or', main: '#e9c46a', second: '#c99a3e', accent: '#fffaf1' }],
    art: (c) => (
      <>
        <path d="M20 36 C9 34 6 24 9 14" stroke={c.second} strokeWidth="1.6" fill="none" />
        <path d="M20 36 C31 34 34 24 31 14" stroke={c.second} strokeWidth="1.6" fill="none" />
        {[16, 22, 28].map((y, i) => (
          <g key={y}>
            <ellipse cx={9 + i} cy={y} rx="4" ry="2" fill={c.main} transform={`rotate(-50 ${9 + i} ${y})`} />
            <ellipse cx={31 - i} cy={y} rx="4" ry="2" fill={c.main} transform={`rotate(50 ${31 - i} ${y})`} />
          </g>
        ))}
        <circle cx="20" cy="22" r="5" fill={c.accent} />
        <path d="M18 22 l1.5 1.5 3-3" stroke={W.cream} strokeWidth="1.4" fill="none" strokeLinecap="round" />
      </>
    ) },
]

export const FRAME_EMOJIS = ['❤️', '⭐', '🌙', '☕', '🐉', '🌸', '📚', '✨', '🦊', '🌊', '🍂', '🔮']

export const decorationOf = (id: string) => DECORATIONS.find((d) => d.id === id)

// Achetable en ce moment ? (les objets de saison ne se vendent qu'à leur période)
export function inSeason(deco: Decoration, month = new Date().getMonth()) {
  if (!deco.season) return true
  const [from, to] = deco.season
  return from <= to ? month >= from && month <= to : month >= from || month <= to
}

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
export const seasonLabel = (deco: Decoration) =>
  deco.season ? `de ${MONTHS[deco.season[0]]} à ${MONTHS[deco.season[1]]}` : ''

// La guirlande se répète sur toute la largeur du meuble, dans les couleurs de sa variante
export function garlandBackground(variant?: string) {
  const deco = decorationOf('garland')
  if (!deco) return undefined
  const v = deco.variants.find((x) => x.id === variant) ?? deco.variants[0]
  const c = { ...deco.colors, ...v }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='60' height='26'><path d='M0 4 Q30 22 60 4' stroke='#6f4a2c' fill='none'/>`
    + `<circle cx='15' cy='12' r='3' fill='${c.main}'/><circle cx='30' cy='15' r='3' fill='${c.second}'/><circle cx='45' cy='12' r='3' fill='${c.accent}'/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") repeat-x`
}

export function DecorationArt({ id, size = 40, variant, extra = {} }: {
  id: string; size?: number; variant?: string; extra?: Extra
}) {
  const deco = decorationOf(id)
  if (!deco) return null
  const v = deco.variants.find((x) => x.id === variant) ?? deco.variants[0]
  const colors: Colors = { ...deco.colors, ...Object.fromEntries(Object.entries(v).filter(([k]) => k in deco.colors)) }
  const px = Math.round(size * (deco.scale ?? 1))
  return (
    <svg width={px} height={px} viewBox="0 0 40 40" aria-hidden className="deco-art">
      {deco.art(colors, extra)}
    </svg>
  )
}
