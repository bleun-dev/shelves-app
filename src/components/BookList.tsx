import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { BookSummary } from '../books'
import { bookKeyOf } from '../books/combine'
import { useCurrentUser } from '../auth/AuthContext'
import { useUserEntries } from '../shelves/useUserEntries'
import { restoreEntry, setStatus } from '../shelves/userBooks'
import { keyOf, STATUS_LABELS, type Status, type UserBook } from '../shelves/types'
import { showToast } from '../ui/toast'
import BookCover from './BookCover'

// Lien vers la fiche, dans l'édition choisie (?edition=original ou ?edition=fr).
// Sans édition précise, la fiche s'ouvre dans la langue de lecture de la personne.
export function bookLink(book: BookSummary) {
  return `/livre/${book.workId}${book.edition ? `?edition=${book.edition}` : ''}`
}

// Ce qu'on peut ranger sans ouvrir la fiche
const QUICK: { status: Status; label: string }[] = [
  { status: 'to_read', label: 'À lire' },
  { status: 'reading', label: 'En cours' },
  { status: 'read', label: 'Déjà lu' },
]

// Liste de résultats. Le résumé est transmis à la fiche livre (state) pour garder
// les titres et couvertures des deux éditions vus dans la liste.
// Chaque livre a un bouton ⋯ pour le ranger directement, et un badge s'il est déjà
// dans ta bibliothèque (même dans une autre édition).
export default function BookList({ books, caption }: {
  books: BookSummary[]
  caption?: (book: BookSummary) => string | null   // une ligne en plus (ex. note et nombre d'avis)
}) {
  const me = useCurrentUser()
  // Même requête que les autres écrans : Firestore la partage, pas de lecture en plus
  const { entries } = useUserEntries(me.uid)
  const [open, setOpen] = useState<string | null>(null)

  // Un toucher ailleurs ferme le menu
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => {
      if (!(e.target as Element).closest('.row-menu, .row-more')) setOpen(null)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])

  // L'entrée de ta bibliothèque pour ce livre : même œuvre, ou même livre dans une autre édition
  const byWork = new Map(entries.map((e) => [e.workId, e]))
  const byKey = new Map(entries.map((e) => [keyOf(e), e]))
  const mineFor = (book: BookSummary): UserBook | null =>
    byWork.get(book.workId) ?? byKey.get(bookKeyOf(book.title, book.authors))
      ?? (book.originalTitle ? byKey.get(bookKeyOf(book.originalTitle, book.authors)) : undefined) ?? null

  async function shelve(book: BookSummary, title: string, previous: UserBook | null, status: Status) {
    setOpen(null)
    if (previous?.status === status) return
    await setStatus(me.uid, book, previous, status)
    showToast(`« ${title} » → ${STATUS_LABELS[status]}`, {
      label: 'Annuler',
      run: () => restoreEntry(me.uid, previous?.workId ?? book.workId, previous),
    })
  }

  return (
    <ul className="book-list">
      {books.map((book) => {
        const original = book.edition === 'original'
        const title = original ? book.originalTitle ?? book.title : book.title
        const cover = original ? book.originalCoverUrl ?? book.coverUrl : book.coverUrl
        const mine = mineFor(book)
        const menuOpen = open === book.workId
        return (
          <li key={book.workId} className="book-list-item">
            <Link to={bookLink(book)} state={{ book }} className="book-row">
              <BookCover url={cover} title={title} />
              <div className="book-row-text">
                <strong>{title}</strong>
                <span>{book.authors.join(', ') || 'Auteur inconnu'}</span>
                {book.year && <span className="muted">{book.year}</span>}
                {caption?.(book) && <span className="list-caption">{caption(book)}</span>}
                {mine && <span className={`in-library tag-${mine.status}`}>✓ {STATUS_LABELS[mine.status]}</span>}
              </div>
            </Link>
            <button
              className="row-more"
              aria-label={`Ranger ${title}`}
              aria-expanded={menuOpen}
              onClick={() => setOpen(menuOpen ? null : book.workId)}
            >
              ⋯
            </button>
            {menuOpen && (
              <div className="row-menu" role="menu">
                {QUICK.map(({ status, label }) => (
                  <button key={status} role="menuitem"
                    className={mine?.status === status ? 'current' : ''}
                    onClick={() => shelve(book, title, mine, status)}>
                    {mine?.status === status ? '✓ ' : ''}{label}
                  </button>
                ))}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
