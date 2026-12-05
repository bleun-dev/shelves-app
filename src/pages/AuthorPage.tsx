import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import BookList from '../components/BookList'
import { bookProvider } from '../books'
import { searchBoth } from '../books/combine'
import { searchGoogle } from '../books/googleBooks'
import { useBooks } from '../hooks/useBooks'
import { BookListSkeleton } from '../components/Skeleton'

type Sort = 'editions' | 'new'

export default function AuthorPage() {
  // React Router décode déjà l'URL : "Victor%20Hugo" → "Victor Hugo"
  const { name = '' } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const sort: Sort = params.get('tri') === 'new' ? 'new' : 'editions'
  const setSort = (s: Sort) => setParams(s === 'new' ? { tri: 'new' } : {}, { replace: true })
  // L'URL de la photo qui n'a pas pu se charger (pour la masquer, et seulement elle)
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null)

  // Infos de l'auteur, gardées en cache (TanStack Query)
  const infoQuery = useQuery({
    queryKey: ['author', name],
    queryFn: () => bookProvider.getAuthor(name).catch(() => null),
  })

  // Tous ses livres : Open Library (jusqu'à 100) + ceux que seul Google Books connaît
  const books = useBooks(`${name}|${sort}`, (signal) =>
    searchBoth(
      bookProvider.discover({ author: name, sort, limit: 100 }, signal),
      searchGoogle(`inauthor:"${name}"`, signal, 40),
    ).then((list) => (sort === 'new' ? [...list].sort((a, b) => (b.year ?? 0) - (a.year ?? 0)) : list)),
  )

  const author = infoQuery.data ?? null

  return (
    <>
      <button className="back" onClick={() => navigate(-1)}>← Retour</button>

      <section className="author-head">
        {author?.photoUrl && author.photoUrl !== failedPhoto && (
          // Pas de photo → Open Library renvoie une erreur 404 → on cache l'image
          <img className="author-photo" src={author.photoUrl} alt="" onError={() => setFailedPhoto(author.photoUrl)} />
        )}
        <div>
          <h1 className="profile-name">{name}</h1>
          {author && (
            <p className="muted small">
              {[author.birthDate, author.deathDate].filter(Boolean).join(' – ')}
              {author.workCount ? `${author.birthDate ? ' · ' : ''}${author.workCount} œuvres sur Open Library` : ''}
            </p>
          )}
        </div>
      </section>

      <div className="segmented">
        <button className={sort === 'editions' ? 'active' : ''} onClick={() => setSort('editions')}>
          Les plus connus
        </button>
        <button className={sort === 'new' ? 'active' : ''} onClick={() => setSort('new')}>
          Les plus récents
        </button>
      </div>

      {books.loading && <BookListSkeleton count={8} />}
      {books.error && <p className="hint">Impossible de charger ses livres. Réessaie dans un instant.</p>}
      {books.books?.length === 0 && <p className="hint">Aucun livre trouvé pour cet auteur.</p>}
      {books.books && (
        <>
          <p className="muted small">{books.books.length} livre{books.books.length > 1 ? 's' : ''}</p>
          <BookList books={books.books} />
        </>
      )}
    </>
  )
}
