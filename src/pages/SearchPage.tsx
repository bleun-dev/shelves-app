import { useState } from 'react'
import { CURRENT_YEAR } from '../utils/format'
import { Link, useSearchParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import BookList from '../components/BookList'
import { useDebounce } from '../hooks/useDebounce'
import { useBooks } from '../hooks/useBooks'
import { bookProvider, type BookSummary } from '../books'
import { GENRES } from '../books/genres'
import { rankSearch, searchMain } from '../books/combine'
import { newestInSubject, searchGoogleAll } from '../books/googleBooks'
import { rankByRating } from '../books/ranking'
import BookCarousel from '../components/BookCarousel'
import { byGenre, useTrendDoc, type GenreListsDoc, type HardcoverTrendDoc } from '../trends/useTrends'
import { groupTopRated, useAllRatings, useGroupTrends } from '../suggestions/useGroupRankings'
import { useUsers, type ReadingLanguage } from '../users/useUsers'
import { useCurrentUser } from '../auth/AuthContext'
import { BookListSkeleton } from '../components/Skeleton'

const MIN_LENGTH = 3

// Pour qui lit en anglais, les listes montrent le titre et la couverture de l'édition originale
// (le lien ouvre aussi la fiche sur l'original). Un livre seulement français reste en français.
function inLanguage<T extends BookSummary>(books: T[], language: ReadingLanguage): T[] {
  if (language !== 'en') return books
  return books.map((b) => (b.originalTitle ? { ...b, edition: 'original' as const } : b))
}

// La recherche et les choix de « Parcourir » sont gardés dans l'URL
// (/recherche?q=veuve+noire, /recherche?genre=sf&tri=rating) : après une fiche livre,
// le bouton retour retrouve exactement la même liste, au même endroit.
export default function SearchPage() {
  const [params, setParams] = useSearchParams()
  const [query, setQueryState] = useState(params.get('q') ?? '')
  const debouncedQuery = useDebounce(query.trim(), 400)

  function setQuery(value: string) {
    setQueryState(value)
    // replace : on ne crée pas une entrée d'historique par lettre tapée
    const next = new URLSearchParams(params)
    if (value.trim()) next.set('q', value)
    else next.delete('q')
    setParams(next, { replace: true })
  }
  const searching = debouncedQuery.length >= MIN_LENGTH

  // Google Books et Open Library en même temps (voir searchMain)
  const search = useBooks(searching ? debouncedQuery : null, (signal) =>
    searchMain(() => searchGoogleAll(debouncedQuery, signal), () => bookProvider.search(debouncedQuery, signal))
      // puis on met en tête les livres qui ressemblent le plus à ce qui a été tapé
      .then((books) => rankSearch(books, debouncedQuery)),
  )

  return (
    <>
      <PageHeader title="Chercher un livre" />
      <div className="search-bar">
        <input
          className="search-input"
          type="search"
          placeholder="Titre ou auteur…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Link to="/scanner" className="btn scan-button" aria-label="Scanner un code-barres">📷</Link>
      </div>

      {searching ? (
        <>
          {search.loading && <BookListSkeleton />}
          {search.error && <p className="hint">La recherche ne répond pas. Réessaie dans un instant.</p>}
          {search.books?.length === 0 && <p className="hint">Aucun résultat pour « {debouncedQuery} ».</p>}
          {search.books && <div className={search.refreshing ? 'refreshing' : undefined}><BookList books={search.books} /></div>}
        </>
      ) : (
        <Browse params={params} setParams={setParams} />
      )}
    </>
  )
}

// Quand la barre de recherche est vide : parcourir par genre
type Sort = 'trending' | 'popular' | 'rating' | 'new'
const SORTS: { id: Sort; label: string; hint: string }[] = [
  { id: 'trending', label: 'Tendances', hint: 'Les livres qui gagnent le plus de lecteurs cette semaine chez les lecteurs de Hardcover.' },
  { id: 'popular', label: 'Populaires', hint: 'Les livres les plus lus de ce genre chez les lecteurs de Hardcover.' },
  { id: 'rating', label: 'Mieux notés', hint: 'Les meilleures notes des lecteurs de Hardcover, en tenant compte du nombre d’avis : un livre noté par 3 personnes ne passe pas devant un livre noté par 3 000.' },
  { id: 'new', label: 'Nouveautés', hint: 'Les dernières parutions, d’après Google Books.' },
]

// Quand la barre de recherche est vide : ce qui se lit chez vous, puis parcourir par genre.
// Tous les choix sont dans l'URL (retour arrière fidèle).
function Browse({ params, setParams }: {
  params: URLSearchParams
  setParams: ReturnType<typeof useSearchParams>[1]
}) {
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    next.set(key, value)
    setParams(next, { replace: true })
  }

  return (
    <>
      <AtHome />
      <h2 className="section-title big">Parcourir</h2>
      <ByGenre params={params} update={update} />
    </>
  )
}

// « Chez vous » : tendances et mieux notés de ton groupe d'amis
function AtHome() {
  const users = useUsers()
  const trends = useGroupTrends()
  const top = groupTopRated(useAllRatings())
  const names = (uids: string[]) => uids.map((u) => users.get(u)?.name ?? '…').join(', ')
  return (
    <>
      <BookCarousel
        title="Chez vous en ce moment"
        hint="Les livres ajoutés, commencés ou finis par ton groupe ces 30 derniers jours."
        items={trends.map((t) => ({ book: t.book, caption: names(t.uids) }))}
      />
      <BookCarousel
        title="Les mieux notés par vous"
        items={top.map((t) => ({ book: t.book, caption: t.caption }))}
      />
    </>
  )
}

function ByGenre({ params, update }: { params: URLSearchParams; update: (k: string, v: string) => void }) {
  const genreId = params.get('genre') ?? GENRES[0].id
  const sort = (SORTS.find((s) => s.id === params.get('tri'))?.id ?? 'trending') as Sort
  // La langue est un réglage du profil (« Je lis en… »), pas une case à cocher ici
  const me = useCurrentUser()
  const language = useUsers().get(me.uid)?.language ?? 'fr'
  const frenchOnly = language === 'fr'
  const englishOnly = language === 'en'
  const genre = GENRES.find((g) => g.id === genreId) ?? GENRES[0]

  // Les tendances viennent du calcul de nuit (trends/hardcover)
  const hardcover = useTrendDoc<HardcoverTrendDoc>('hardcover')
  // Sans calcul de nuit (pas encore installé), « Tendances » retombe sur Open Library
  const nightlyTrending = sort === 'trending' && !hardcover.loading && !hardcover.missing
  const fromNightly = nightlyTrending || (sort === 'trending' && hardcover.loading)

  // Populaires et Mieux notés : les listes préparées chaque nuit depuis Hardcover (genres
  // donnés par ses lecteurs, bien plus fiables). Open Library seulement si elles manquent.
  const lists = useTrendDoc<GenreListsDoc>(`genre-${genre.id}`)
  const listSort = sort === 'popular' ? 'popular' : sort === 'rating' ? 'rated' : null
  const hcBooks = listSort && lists.data
    ? lists.data[listSort].filter((i) => language !== 'fr' || i.hasFrench).slice(0, 30)
    : null
  const fromLists = !!hcBooks && hcBooks.length >= 8
  const waitLists = !!listSort && lists.loading

  const browse = useBooks(fromNightly || fromLists || waitLists ? null : `${genre.id}|${sort}|${language}`, async (signal) => {
    switch (sort) {
      case 'trending': {
        // Solution de secours, seulement si le calcul de nuit n'a jamais tourné : le tri
        // « trending » d'Open Library fait remonter beaucoup de classiques étudiés en cours,
        // donc on garde les livres parus ces 3 dernières années (6 s'il y en a trop peu).
        const recent = await bookProvider.discover({ subject: genre.query, sort: 'trending', frenchOnly, englishOnly, sinceYear: CURRENT_YEAR - 3 }, signal)
        if (recent.length >= 8) return recent
        return bookProvider.discover({ subject: genre.query, sort: 'trending', frenchOnly, englishOnly, sinceYear: CURRENT_YEAR - 6 }, signal)
      }
      case 'popular':
        return bookProvider.discover({ subject: genre.query, sort: 'readinglog', frenchOnly, englishOnly }, signal)
      case 'rating': {
        // On prend les 100 livres les plus lus du genre, puis on les re-classe par note
        // bayésienne : la note d'Open Library seule favorise les livres notés une fois.
        const pool = await bookProvider.discover({ subject: genre.query, sort: 'readinglog', frenchOnly, englishOnly, limit: 100 }, signal)
        return rankByRating(pool).slice(0, 30)
      }
      case 'new': {
        if (language !== 'both') return newestInSubject(genre.google, signal, language)
        // Les deux langues : on mélange les nouveautés françaises et anglaises, une sur deux
        const [fr, en] = await Promise.all([newestInSubject(genre.google, signal, 'fr'), newestInSubject(genre.google, signal, 'en')])
        return Array.from({ length: Math.max(fr.length, en.length) }, (_, i) => [fr[i], en[i]]).flat().filter((b) => !!b)
      }
    }
  })

  const rating = (b: { ratingAvg?: number | null; ratingCount?: number | null }) =>
    b.ratingAvg && b.ratingCount
      ? `${b.ratingAvg.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}★ · ${b.ratingCount.toLocaleString('fr-FR')} avis`
      : null

  return (
    <>
      <div className="tags-filter">
        {GENRES.map((g) => (
          <button key={g.id} className={g.id === genreId ? 'chip active' : 'chip'} onClick={() => update('genre', g.id)}>
            {g.label}
          </button>
        ))}
      </div>
      <div className="browse-options">
        <div className="segmented">
          {SORTS.map((s) => (
            <button key={s.id} className={sort === s.id ? 'active' : ''} onClick={() => update('tri', s.id)}>
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <p className="muted small">{SORTS.find((s) => s.id === sort)?.hint}</p>

      {fromNightly ? (
        <NightlyList genreId={genre.id} genreLabel={genre.label} language={language} hardcover={hardcover} onPopular={() => update('tri', 'popular')} />
      ) : sort === 'trending' && hardcover.missing ? (
        <p className="muted small nightly-note">Le calcul de nuit n'est pas encore installé : tendances provisoires d'Open Library.</p>
      ) : null}
      {fromLists && hcBooks && (
        <BookList books={inLanguage(hcBooks, language)} caption={(b) => {
          const item = hcBooks.find((i) => i.workId === b.workId)
          if (!item) return null
          return sort === 'rating' && item.rating
            ? `${item.rating.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}★ · ${(item.ratingsCount ?? 0).toLocaleString('fr-FR')} avis sur Hardcover`
            : `${item.readers.toLocaleString('fr-FR')} lecteurs sur Hardcover`
        }} />
      )}
      {(browse.loading || waitLists) && <BookListSkeleton />}
      {browse.error && <p className="hint">La source ne répond pas. Réessaie dans un instant.</p>}
      {browse.books?.length === 0 && (
        <p className="hint">Rien trouvé.</p>
      )}
      {browse.books && (
        <div className={browse.refreshing ? 'refreshing' : undefined}>
          <BookList books={inLanguage(browse.books, language)} caption={sort === 'rating' || sort === 'popular' ? rating : undefined} />
        </div>
      )}
    </>
  )
}

// Les tendances calculées chaque nuit (Hardcover)
function NightlyList({ genreId, genreLabel, language, hardcover, onPopular }: {
  onPopular: () => void
  genreId: string
  genreLabel: string
  language: ReadingLanguage
  hardcover: ReturnType<typeof useTrendDoc<HardcoverTrendDoc>>
}) {
  if (hardcover.loading) return <BookListSkeleton />
  if (!hardcover.data) {
    return <p className="hint">Le calcul de nuit n'a pas encore tourné : cette liste apparaîtra après sa première exécution.</p>
  }
  const pool = hardcover.data.items.filter((i) => i.workId && (language !== 'fr' || i.hasFrench))
  const { items, allGenres } = byGenre(pool, genreId)
  const books = inLanguage(items.map((i) => ({ ...i, workId: i.workId as string })), language)
  const caption = (b: { workId: string }) => {
    const item = items.find((i) => i.workId === b.workId)
    if (!item) return null
    return hardcover.data?.warmup || item.growth <= 0
      ? `${item.readers.toLocaleString('fr-FR')} lecteurs sur Hardcover`
      : `+${item.growth.toLocaleString('fr-FR')} lecteurs cette semaine`
  }
  return (
    <>
      {hardcover.data.warmup && (
        <p className="muted small nightly-note">
          Rodage : il faut quelques jours d'historique pour mesurer les tendances. En attendant, voici les livres récents les plus lus.
        </p>
      )}
      {allGenres && (
        <p className="hint">
          Pas encore assez de tendances en {genreLabel.toLowerCase()} cette semaine.{' '}
          <button className="link-button" onClick={onPopular}>Voir les plus populaires →</button>
        </p>
      )}
      {allGenres ? null : books.length === 0 ? <p className="hint">Rien pour l'instant.</p> : <BookList books={books} caption={caption} />}
    </>
  )
}
