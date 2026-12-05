import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { useCurrentUser } from '../auth/AuthContext'
import { bookProvider, type BookDetails } from '../books'
import { createAlias, deleteAlias, type BookAlias } from '../books/aliases'
import { rankSearch, searchMain } from '../books/combine'
import { searchGoogleAll } from '../books/googleBooks'
import { useBooks } from '../hooks/useBooks'
import { useDebounce } from '../hooks/useDebounce'
import BookCover from './BookCover'
import { BookListSkeleton } from './Skeleton'

type Props = {
  book: BookDetails
  rootId: string               // la fiche de référence du groupe (peut être `book` elle-même)
  aliases: BookAlias[]         // les fiches reliées à la référence
  onLinked: (rootId: string) => void
}

// Les autres éditions reliées à ce livre, et le bouton pour en relier une nouvelle.
// Relier ne redirige pas : chaque fiche garde sa langue, seuls les avis sont partagés.
export default function MergePanel({ book, rootId, aliases, onLinked }: Props) {
  const me = useCurrentUser()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [rootTitle, setRootTitle] = useState<{ id: string; title: string } | null>(null)
  const q = useDebounce(query.trim(), 400)

  // Titre de la fiche de référence, pour l'afficher dans la liste
  useEffect(() => {
    if (rootId === book.workId) return
    let cancelled = false
    getDoc(doc(db, 'books', rootId)).then((snap) => {
      if (!cancelled) setRootTitle({ id: rootId, title: (snap.data()?.title as string) ?? rootId })
    })
    return () => {
      cancelled = true
    }
  }, [rootId, book.workId])

  const results = useBooks(open && q.length >= 3 ? q : null, (signal) =>
    searchMain(() => searchGoogleAll(q, signal), () => bookProvider.search(q, signal)).then((list) =>
      rankSearch(list, q).filter((b) => b.workId !== book.workId).slice(0, 8),
    ),
  )

  // Les autres fiches du groupe (sans la fiche actuelle)
  const linked = [
    ...(rootId !== book.workId ? [{ id: rootId, title: rootTitle?.id === rootId ? rootTitle.title : '…', alias: null }] : []),
    ...aliases.filter((a) => a.id !== book.workId).map((a) => ({ id: a.id, title: a.fromTitle, alias: a })),
  ]
  // Le lien de CETTE fiche vers la référence (pour pouvoir le défaire)
  const myLink = aliases.find((a) => a.id === book.workId) ?? null

  async function link(targetId: string, targetTitle: string) {
    if (!window.confirm(`Relier « ${book.title} » à « ${targetTitle} » ? Chaque fiche garde sa langue, les avis seront partagés.`)) return
    setError(null)
    try {
      onLinked(await createAlias(book.workId, targetId, book.title, me.uid, 'manual'))
      setOpen(false)
      setQuery('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <section className="merge">
      {linked.length > 0 && (
        <div className="merged-list">
          <p className="muted small">Autres éditions reliées (avis partagés) :</p>
          <ul>
            {linked.map((l) => (
              <li key={l.id} className="small">
                <Link to={`/livre/${l.id}`}>{l.title}</Link>
                {l.alias?.reason === 'isbn' && <span className="muted"> (même ISBN)</span>}
                {l.alias?.createdBy === me.uid && (
                  <button className="link-button small" onClick={() => deleteAlias(l.id)}>Délier</button>
                )}
              </li>
            ))}
          </ul>
          {myLink?.createdBy === me.uid && (
            <button className="link-button small" onClick={() => deleteAlias(book.workId).then(() => onLinked(book.workId))}>
              Délier cette fiche
            </button>
          )}
        </div>
      )}

      {!open ? (
        <button className="link-button small" onClick={() => setOpen(true)}>
          Ce livre existe sous une autre fiche (autre édition, traduction) ?
        </button>
      ) : (
        <div className="card">
          <h2>C'est le même livre que…</h2>
          <p className="muted small">
            Cherche l'autre fiche (par exemple le titre original). Chaque fiche gardera sa langue,
            mais les avis seront visibles sur les deux.
          </p>
          <input
            className="search-input"
            type="search"
            placeholder="Titre ou auteur…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          {results.loading && <BookListSkeleton count={3} />}
          {results.books?.length === 0 && <p className="hint">Aucun résultat.</p>}
          {results.books && (
            <ul className="book-list">
              {results.books.map((b) => {
                const title = b.edition === 'original' ? b.originalTitle ?? b.title : b.title
                return (
                  <li key={b.workId}>
                    <button className="book-row merge-choice" onClick={() => link(b.workId, title)}>
                      <BookCover url={b.coverUrl} title={title} />
                      <span className="book-row-text">
                        <strong>{title}</strong>
                        <span>{b.authors.join(', ') || 'Auteur inconnu'}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          {error && <p className="hint">{error}</p>}
          <button className="btn" onClick={() => setOpen(false)}>Annuler</button>
        </div>
      )}
    </section>
  )
}
