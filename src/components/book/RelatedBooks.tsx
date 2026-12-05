import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { bookProvider, type BookSummary } from '../../books'
import { bookKeyOf } from '../../books/combine'
import { findSeries, type Series } from '../../books/series'
import { genresOf } from '../../books/genres'
import { specificSubjects } from '../../books/ranking'
import { useCurrentUser } from '../../auth/AuthContext'
import { useUserEntries } from '../../shelves/useUserEntries'
import { keyOf } from '../../shelves/types'
import BookCarousel from '../BookCarousel'
import BookCover from '../BookCover'

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '')

// Retrouve chaque tome sur Open Library (couverture, lien vers sa fiche)
async function resolveTomes(series: Series, author: string, signal: AbortSignal) {
  return Promise.all(series.books.slice(0, 12).map(async (tome) => {
    const found = await bookProvider.search(`${tome.title} ${author}`, signal).catch(() => [] as BookSummary[])
    const match = found.find((b) => [b.title, b.originalTitle].some((t) => t && norm(t).startsWith(norm(tome.title).slice(0, 12))))
    return { ...tome, book: match ?? null }
  }))
}

// « Dans le même esprit » : des livres qui partagent les thèmes précis de celui-ci
// (« Opium War », « Shamans »…), sinon son genre. On essaie du plus précis au plus large.
async function findSimilar(raw: string[], signal: AbortSignal): Promise<{ because: string; books: BookSummary[] }> {
  // Google range ses catégories en « Fiction / Fantasy / Epic » : on garde chaque morceau
  const subjects = [...new Set(raw.flatMap((s) => s.split(' / ').reverse()))]
  const [first, second] = specificSubjects(subjects)
  const genre = genresOf(subjects)[0]
  const attempts: { because: string; subject: string }[] = []
  if (first && second) attempts.push({ because: `${first}, ${second}`, subject: `"${first}" subject:"${second}"` })
  if (first) attempts.push({ because: first, subject: `"${first}"` })
  if (genre) attempts.push({ because: genre.label, subject: genre.query })
  for (const attempt of attempts) {
    const books = await bookProvider.discover({ subject: attempt.subject, sort: 'readinglog', limit: 30 }, signal).catch(() => [])
    if (books.length >= 6) return { because: attempt.because, books }
  }
  return { because: '', books: [] }
}

// Sous le résumé : les autres tomes de la série, puis d'autres livres du même auteur
export default function RelatedBooks({ book, subjects }: { book: BookSummary; subjects: string[] }) {
  const me = useCurrentUser()
  const { entries: mine } = useUserEntries(me.uid)
  const author = book.authors[0] ?? ''
  const titles = [book.title, book.originalTitle].filter(Boolean) as string[]

  const series = useQuery({
    queryKey: ['series', titles.join('|'), author],
    enabled: !!author,
    staleTime: 24 * 3600_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const found = await findSeries(titles, author, signal).catch(() => null)
      return found ? { name: found.name, tomes: await resolveTomes(found, author, signal) } : null
    },
  })

  const byAuthor = useQuery({
    queryKey: ['byAuthor', author],
    enabled: !!author,
    staleTime: 24 * 3600_000,
    queryFn: ({ signal }) => bookProvider.discover({ author, sort: 'readinglog', limit: 24 }, signal),
  })

  const similar = useQuery({
    queryKey: ['similar', book.workId],
    enabled: subjects.length > 0,
    staleTime: 24 * 3600_000,
    retry: false,
    queryFn: ({ signal }) => findSimilar(subjects, signal),
  })

  // Pas deux fois le même livre : ni celui de la fiche, ni les tomes déjà montrés
  const hidden = new Set([bookKeyOf(book.title, book.authors), ...(series.data?.tomes ?? []).map((t) => bookKeyOf(t.title, book.authors))])
  const others = (byAuthor.data ?? [])
    .filter((b) => b.workId !== book.workId && !hidden.has(bookKeyOf(b.title, b.authors)))
    .slice(0, 12)

  // Similaires : ni ce livre, ni ses tomes, ni le même auteur (rangée du dessus),
  // ni ce que tu as déjà dans ta bibliothèque
  const authors = new Set(book.authors.map((a) => a.toLowerCase()))
  const myKeys = new Set(mine.map(keyOf))
  const myIds = new Set(mine.map((e) => e.workId))
  const alike = (similar.data?.books ?? [])
    .filter((b) => b.workId !== book.workId && !hidden.has(bookKeyOf(b.title, b.authors)))
    .filter((b) => !b.authors.some((a) => authors.has(a.toLowerCase())))
    .filter((b) => !myIds.has(b.workId) && !myKeys.has(bookKeyOf(b.title, b.authors)))
    .slice(0, 12)

  const current = (t: { title: string; book: BookSummary | null }) =>
    t.book?.workId === book.workId || titles.some((x) => norm(x) === norm(t.title))

  return (
    <>
      {series.data && (
        <section className="carousel-section series">
          <h3 className="section-title">Série{series.data.name ? ` · ${series.data.name}` : ''}</h3>
          <div className="carousel">
            {series.data.tomes.map((t) => {
              const content = (
                <>
                  <BookCover url={t.book?.coverUrl ?? null} title={t.title} size="medium" />
                  <span className="carousel-title">{t.title}</span>
                  <span className="muted small">{t.ordinal ? `Tome ${t.ordinal}` : t.year ?? ''}{current(t) ? ' · celui-ci' : ''}</span>
                </>
              )
              return (
                <div key={t.item} className={current(t) ? 'carousel-item current' : 'carousel-item'}>
                  {t.book ? (
                    <Link to={`/livre/${t.book.workId}`} state={{ book: t.book }} className="carousel-link">{content}</Link>
                  ) : (
                    <Link to={`/recherche?q=${encodeURIComponent(`${t.title} ${author}`)}`} className="carousel-link">{content}</Link>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}

      {others.length > 0 && (
        <BookCarousel
          title={`Du même auteur`}
          hint={author}
          items={others.map((b) => ({ book: b, caption: b.year ? String(b.year) : undefined }))}
        />
      )}
      {author && (
        <Link className="link-button" to={`/auteur/${encodeURIComponent(author)}`}>Tous les livres de {author} →</Link>
      )}

      {alike.length > 0 && (
        <BookCarousel
          title="Dans le même esprit"
          hint={similar.data?.because ? `Autour de : ${similar.data.because}` : undefined}
          items={alike.map((b) => ({ book: b, caption: b.authors[0] }))}
        />
      )}
    </>
  )
}
