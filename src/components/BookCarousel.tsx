import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { BookSummary } from '../books'
import BookCover from './BookCover'

type Item = { book: BookSummary; caption?: string; reason?: string; noActions?: boolean }

// Ce qu'on peut faire d'une suggestion sans ouvrir sa fiche (menu ⋯ sur la couverture)
export type QuickActions = {
  onToRead: (book: BookSummary) => void
  onRead: (book: BookSummary) => void
  onDismiss: (book: BookSummary) => void
}

type Props = {
  title: string
  items: Item[]
  hint?: string            // une phrase sous le titre (d'où vient la rangée)
  actions?: QuickActions   // affiche le petit bouton ⋯ sur chaque couverture
}

// Une rangée de couvertures qui défile horizontalement
export default function BookCarousel({ title, items, hint, actions }: Props) {
  // Un seul menu ouvert à la fois
  const [open, setOpen] = useState<string | null>(null)
  if (items.length === 0) return null

  const run = (action: (book: BookSummary) => void, book: BookSummary) => {
    setOpen(null)
    action(book)
  }

  return (
    <section className="carousel-section">
      <h3 className="section-title">{title}</h3>
      {hint && <p className="muted small carousel-hint">{hint}</p>}
      <div className="carousel">
        {items.map(({ book, caption, reason, noActions }) => (
          <div key={book.workId} className="carousel-item">
            <Link to={`/livre/${book.workId}`} state={{ book }} className="carousel-link">
              <BookCover url={book.coverUrl} title={book.title} size="medium" />
              <span className="carousel-title">{book.title}</span>
              {caption && <span className="muted small">{caption}</span>}
              {reason && <span className="carousel-reason">{reason}</span>}
            </Link>
            {actions && !noActions && (
              <>
                <button
                  className="more-button"
                  aria-label={`Actions pour ${book.title}`}
                  aria-expanded={open === book.workId}
                  onClick={() => setOpen(open === book.workId ? null : book.workId)}
                >
                  {open === book.workId ? '✕' : '⋯'}
                </button>
                {/* Le menu recouvre la couverture : il reste dans la rangée, même quand elle défile */}
                {open === book.workId && (
                  <div className="quick-menu" role="menu">
                    <button role="menuitem" onClick={() => run(actions.onToRead, book)}>À lire</button>
                    <button role="menuitem" onClick={() => run(actions.onRead, book)}>Déjà lu</button>
                    <button role="menuitem" className="quiet" onClick={() => run(actions.onDismiss, book)}>Pas pour moi</button>
                  </div>
                )}
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
