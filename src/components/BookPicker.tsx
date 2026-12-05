import { useState } from 'react'
import { useCurrentUser } from '../auth/AuthContext'
import { bookProvider, type BookSummary } from '../books'
import { rankSearch, searchMain } from '../books/combine'
import { searchGoogleAll } from '../books/googleBooks'
import { useBooks } from '../hooks/useBooks'
import { useDebounce } from '../hooks/useDebounce'
import { useUserEntries } from '../shelves/useUserEntries'
import { STATUS_LABELS, type UserBook } from '../shelves/types'
import BookCover from './BookCover'

export type PickedBook = Pick<BookSummary, 'workId' | 'title' | 'authors' | 'coverUrl'>

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const RANK = { reading: 0, to_read: 1, read: 2, abandoned: 3 } as const

// Choisir un livre : on cherche d'abord dans sa bibliothèque (titre ou auteur), et si on ne
// le trouve pas, dans tous les livres. Sans recherche : tes lectures en cours, ta pile, puis le reste.
export default function BookPicker({ onPick, picked = [], favoritesFirst, placeholder = 'Cherche dans ta bibliothèque…' }: {
  onPick: (book: PickedBook) => void
  picked?: string[]                // workIds déjà choisis (cochés)
  favoritesFirst?: boolean         // tes coups de cœur d'abord (pour recommander)
  placeholder?: string
}) {
  const me = useCurrentUser()
  const { entries } = useUserEntries(me.uid)
  const [query, setQuery] = useState('')
  const [everywhere, setEverywhere] = useState(false)
  const q = useDebounce(query.trim(), 350)

  const sorted = [...entries].sort(favoritesFirst
    ? (a, b) => (b.rating ?? 0) - (a.rating ?? 0)
    : (a, b) => RANK[a.status] - RANK[b.status] || (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0))
  const mine = query.trim()
    ? sorted.filter((e) => norm(`${e.title} ${e.authors.join(' ')}`).includes(norm(query.trim())))
    : sorted
  const shownMine = mine.slice(0, query.trim() ? 20 : 8)

  const catalog = useBooks(everywhere && q.length >= 3 ? `picker|${q}` : null, (signal) =>
    searchMain(() => searchGoogleAll(q, signal), () => bookProvider.search(q, signal)).then((list) => rankSearch(list, q).slice(0, 8)))

  const row = (book: PickedBook, status?: UserBook['status']) => (
    <li key={book.workId}>
      <button className={picked.includes(book.workId) ? 'picker-row picked' : 'picker-row'} onClick={() => onPick(book)}>
        <BookCover url={book.coverUrl} title={book.title} />
        <span>
          <strong>{book.title}</strong><br />
          <span className="muted small">{book.authors.join(', ')}{status ? ` · ${STATUS_LABELS[status]}` : ''}</span>
        </span>
        {picked.includes(book.workId) && <span className="picker-check">✓</span>}
      </button>
    </li>
  )

  return (
    <div className="book-picker">
      <input className="search-input" value={query} placeholder={everywhere ? 'Cherche n’importe quel livre…' : placeholder}
        onChange={(e) => setQuery(e.target.value)} />
      <div className="segmented picker-scope">
        <button className={everywhere ? '' : 'active'} onClick={() => setEverywhere(false)}>Ma bibliothèque</button>
        <button className={everywhere ? 'active' : ''} onClick={() => setEverywhere(true)}>Tous les livres</button>
      </div>

      {!everywhere ? (
        <>
          <ul className="picker-list">{shownMine.map((e) => row(e, e.status))}</ul>
          {query.trim() && mine.length === 0 && (
            <p className="muted small">
              Pas dans ta bibliothèque.{' '}
              <button className="link-button" onClick={() => setEverywhere(true)}>Le chercher dans tous les livres →</button>
            </p>
          )}
          {!query.trim() && entries.length > shownMine.length && (
            <p className="muted small">Tape un titre ou un auteur pour retrouver un livre parmi tes {entries.length}.</p>
          )}
        </>
      ) : q.length < 3 ? (
        <p className="muted small">Tape au moins 3 lettres.</p>
      ) : catalog.loading ? (
        <p className="muted small">Recherche…</p>
      ) : (
        <ul className="picker-list">{(catalog.books ?? []).map((b) => row(b))}</ul>
      )}
    </div>
  )
}
