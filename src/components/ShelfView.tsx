import { Link, useSearchParams } from 'react-router-dom'
import ProgressBar from './ProgressBar'
import BookCover from './BookCover'
import StarRating from './StarRating'
import { percentOf, STATUSES, STATUS_LABELS, type Status, type UserBook } from '../shelves/types'
import { formatDate } from '../utils/format'

// Les tris proposés au-dessus de la liste (gardés dans l'URL : ?tri=rating)
type Sort = 'recent' | 'oldest' | 'rating' | 'title' | 'author' | 'progress'
const SORTS: { id: Sort; label: string; only?: Status }[] = [
  { id: 'recent', label: 'Ajout récent' },
  { id: 'oldest', label: 'Ajout ancien' },
  { id: 'rating', label: 'Meilleure note' },
  { id: 'title', label: 'Titre (A → Z)' },
  { id: 'author', label: 'Auteur (A → Z)' },
  { id: 'progress', label: 'Avancement', only: 'reading' },
]
const SORT_KEY = 'blossom-shelf-sort'
const savedSort = (): Sort | null => {
  try { return localStorage.getItem(SORT_KEY) as Sort | null } catch { return null }
}

type Props = {
  entries: UserBook[]
  emptyText: string
}

// Les 4 étagères en onglets, avec un filtre par tag au-dessus.
// Utilisé pour ta bibliothèque ET pour le profil d'un ami.
export default function ShelfView({ entries, emptyText }: Props) {
  // Onglet et tag dans l'URL (?etagere=read&tag=Été) : le bouton retour les retrouve
  const [params, setParams] = useSearchParams()
  const chosenShelf = (STATUSES as readonly string[]).includes(params.get('etagere') ?? '')
    ? (params.get('etagere') as Status)
    : null
  const tag = params.get('tag')
  const update = (key: string, value: string | null) => {
    const next = new URLSearchParams(params)
    if (value === null) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }
  const setChosenShelf = (s: Status) => update('etagere', s)
  const setTag = (t: string | null) => update('tag', t)
  const setSort = (value: Sort) => {
    try { localStorage.setItem(SORT_KEY, value) } catch { /* pas grave : le tri reste dans l'URL */ }
    update('tri', value === 'recent' ? null : value)
  }

  const allTags = [...new Set(entries.flatMap((e) => e.tags))].sort((a, b) => a.localeCompare(b, 'fr'))
  const filtered = tag ? entries.filter((e) => e.tags.includes(tag)) : entries

  // Onglet affiché : celui choisi, sinon la première étagère non vide
  const shelf =
    chosenShelf ?? STATUSES.find((s) => filtered.some((e) => e.status === s)) ?? 'reading'

  const sorts = SORTS.filter((x) => !x.only || x.only === shelf)
  const wanted = (params.get('tri') ?? savedSort() ?? 'recent') as Sort
  const sort = sorts.some((x) => x.id === wanted) ? wanted : 'recent'
  const books = sortEntries(filtered.filter((e) => e.status === shelf), sort)

  return (
    <>
      {allTags.length > 0 && (
        <div className="tags-filter">
          <button className={tag === null ? 'chip active' : 'chip'} onClick={() => setTag(null)}>
            Tout
          </button>
          {allTags.map((t) => (
            <button key={t} className={tag === t ? 'chip active' : 'chip'} onClick={() => setTag(t)}>
              #{t}
            </button>
          ))}
        </div>
      )}

      <div className="tabs" role="tablist">
        {STATUSES.map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={shelf === s}
            className={shelf === s ? 'tab active' : 'tab'}
            onClick={() => setChosenShelf(s)}
          >
            {STATUS_LABELS[s]} <span className="count">{filtered.filter((e) => e.status === s).length}</span>
          </button>
        ))}
      </div>

      {books.length > 1 && (
        <label className="shelf-sort">
          <span className="muted small">Trier par</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            {sorts.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </label>
      )}

      {books.length === 0 ? (
        <p className="hint">{emptyText}</p>
      ) : (
        <ul className="book-list">
          {books.map((entry) => (
            <li key={entry.workId}>
              <Link to={`/livre/${entry.workId}`} className="book-row">
                <BookCover url={entry.coverUrl} title={entry.title} />
                <div className="book-row-text">
                  <strong>{entry.title}</strong>
                  <span>{entry.authors.join(', ') || 'Auteur inconnu'}</span>
                  {entry.rating && <StarRating value={entry.rating} size="small" />}
                  {entry.status === 'reading' && entry.progress && (
                    <ProgressBar percent={percentOf(entry.progress)}
                      label={percentOf(entry.progress) === null ? `p. ${entry.progress.page}` : undefined} />
                  )}
                  <span className="muted small">{entryDate(entry)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

// Date d'arrivée sur l'étagère. Lus et abandonnés : la date de fin. Les entrées plus
// anciennes que ce tri n'ont pas shelvedAt : on prend la meilleure date connue.
function shelfTime(e: UserBook): number {
  const finished = e.status === 'read' || e.status === 'abandoned' ? e.finishedAt : null
  return (finished ?? e.shelvedAt ?? e.startedAt ?? e.updatedAt).toMillis()
}

const byText = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base', ignorePunctuation: true })
// « Le Prince cruel » se range à P, « The Poppy War » à P, « L'Ombre » à O
const sortTitle = (t: string) => t.replace(/^(le |la |les |l['’]|un |une |des |the |a |an )/i, '')
// Les auteurs par nom de famille (dernier mot)
const lastName = (e: UserBook) => (e.authors[0] ?? '').trim().split(/\s+/).pop() ?? ''

function sortEntries(list: UserBook[], sort: Sort): UserBook[] {
  const recent = (a: UserBook, b: UserBook) => shelfTime(b) - shelfTime(a)
  const sorted = [...list]
  switch (sort) {
    case 'recent': return sorted.sort(recent)
    case 'oldest': return sorted.sort((a, b) => -recent(a, b))
    // Les livres non notés à la fin
    case 'rating': return sorted.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || recent(a, b))
    case 'title': return sorted.sort((a, b) => byText(sortTitle(a.title), sortTitle(b.title)))
    case 'author': return sorted.sort((a, b) => byText(lastName(a), lastName(b)) || byText(sortTitle(a.title), sortTitle(b.title)))
    case 'progress': return sorted.sort((a, b) => (percentOf(b.progress ?? null) ?? -1) - (percentOf(a.progress ?? null) ?? -1) || recent(a, b))
  }
}

function entryDate(e: UserBook): string | null {
  if (e.status === 'read' && e.finishedAt) return `Lu le ${formatDate(e.finishedAt)}`
  if (e.status === 'abandoned' && e.finishedAt) return `Abandonné le ${formatDate(e.finishedAt)}`
  if (e.status === 'reading' && e.startedAt) return `Commencé le ${formatDate(e.startedAt)}`
  return null
}
