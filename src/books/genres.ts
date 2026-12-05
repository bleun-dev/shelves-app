// Les genres proposés pour parcourir les livres.
// - query   : ce qu'on envoie à Open Library (subject:…)
// - matches : les mots qui, trouvés dans les sujets d'un livre, le rangent dans ce genre
//   (sert à deviner tes genres préférés pour les suggestions)
// - google  : la catégorie équivalente sur Google Books (pour les nouveautés)
export type Genre = { id: string; label: string; emoji: string; query: string; google: string; matches: string[] }

export const GENRES: Genre[] = [
  { id: 'fantasy', emoji: '🐉', google: 'fantasy', label: 'Fantasy', query: 'fantasy', matches: ['fantasy', 'fantastique'] },
  // Romantasy : à la fois romance et fantasy (voir genresOf), ou le mot lui-même
  { id: 'romantasy', emoji: '🧚', google: 'fantasy romance', label: 'Romantasy', query: 'fantasy subject:romance', matches: ['romantasy'] },
  // Dark romance : des romances sombres (relations toxiques, mafia…)
  { id: 'darkromance', emoji: '🖤', google: 'dark romance', label: 'Dark romance', query: '"dark romance"', matches: ['dark romance'] },
  { id: 'romance', emoji: '💘', google: 'romance', label: 'Romance', query: 'romance', matches: ['romance', 'love stories', 'roman d\'amour'] },
  // Cosy : romance ou fantasy « sans prise de tête » (cosy fantasy, cosy romance…) : un livre peut être cosy ET fantasy
  { id: 'cosy', emoji: '🧸', google: 'cozy', label: 'Cosy', query: 'cozy', matches: ['cozy', 'cosy', 'low stakes', 'low-stakes', 'feel-good', 'feel good', 'feelgood'] },
  { id: 'sf', emoji: '🚀', google: 'science fiction', label: 'Science-fiction', query: '"science fiction"', matches: ['science fiction', 'science-fiction'] },
  { id: 'policier', emoji: '🔎', google: 'mystery', label: 'Policier', query: '"detective and mystery stories"', matches: ['detective', 'mystery', 'crime', 'policier'] },
  { id: 'thriller', emoji: '🔪', google: 'thriller', label: 'Thriller', query: 'thriller', matches: ['thriller', 'suspense'] },
  { id: 'historique', emoji: '🏰', google: 'historical', label: 'Historique', query: '"historical fiction"', matches: ['historical fiction', 'roman historique'] },
  { id: 'horreur', emoji: '👻', google: 'horror', label: 'Horreur', query: 'horror', matches: ['horror', 'horreur'] },
  { id: 'ya', emoji: '🎒', google: 'young adult', label: 'Young adult', query: '"young adult fiction"', matches: ['young adult', 'juvenile fiction'] },
  { id: 'manga', emoji: '🎨', google: 'manga', label: 'Manga & BD', query: 'manga', matches: ['manga', 'comic', 'graphic novel', 'bandes dessinées'] },
]

// Les genres d'un livre d'après ses sujets Open Library
// (Google écrit « Fiction / Romance / Fantasy » : ça marche aussi).
// Un livre à la fois romance et fantasy est une romantasy. Les genres précis passent en premier.
export function genresOf(subjects: string[]): Genre[] {
  const text = subjects.join(' | ').toLowerCase()
  const found = GENRES.filter((g) => g.matches.some((m) => text.includes(m)))
  const has = (id: string) => found.some((g) => g.id === id)
  const romantasy = GENRES.find((g) => g.id === 'romantasy') as Genre
  let result = found
  if (!has('romantasy') && has('romance') && has('fantasy')) result = [romantasy, ...found]
  // Les genres les plus précis d'abord : dark romance, puis romantasy
  const rank = (g: Genre) => (g.id === 'darkromance' ? 0 : g.id === 'romantasy' ? 1 : 2)
  return [...result].sort((a, b) => rank(a) - rank(b))
}

export const genreById = (id: string) => GENRES.find((g) => g.id === id)
