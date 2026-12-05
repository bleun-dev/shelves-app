import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { quotePlace, subscribeToUserQuotes, type Quote } from '../social/quotes'
import type { UserBook } from '../shelves/types'
import BookCover from './BookCover'
import SpoilerText from './SpoilerText'
import StarRating from './StarRating'

const PREVIEW = 3

// Sur un profil : ses critiques et ses citations, dans deux onglets
export default function ProfileWritings({ uid, entries, own }: { uid: string; entries: UserBook[]; own?: boolean }) {
  const [tab, setTab] = useState<'reviews' | 'quotes'>('reviews')
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [all, setAll] = useState(false)
  useEffect(() => subscribeToUserQuotes(uid, (q) => setQuotes([...q].sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis()))), [uid])

  const reviews = entries.filter((e) => e.review)
    .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0))
  if (reviews.length === 0 && quotes.length === 0) return null

  const list = tab === 'reviews' ? reviews : quotes
  const shown = all ? list : list.slice(0, PREVIEW)

  return (
    <section className="writings">
      <div className="segmented writings-tabs">
        <button className={tab === 'reviews' ? 'active' : ''} onClick={() => { setTab('reviews'); setAll(false) }}>
          {own ? 'Mes critiques' : 'Critiques'} ({reviews.length})
        </button>
        <button className={tab === 'quotes' ? 'active' : ''} onClick={() => { setTab('quotes'); setAll(false) }}>
          {own ? 'Mes citations' : 'Citations'} ({quotes.length})
        </button>
      </div>

      {list.length === 0 ? (
        <p className="hint">{tab === 'reviews' ? 'Pas encore de critique.' : 'Pas encore de citation.'}</p>
      ) : (
        <ul className="writings-list">
          {tab === 'reviews'
            ? (shown as UserBook[]).map((e) => (
              <li key={e.workId} className="card writing">
                <Link to={`/livre/${e.workId}`}><BookCover url={e.coverUrl} title={e.title} /></Link>
                <div>
                  <Link to={`/livre/${e.workId}`} className="feed-book">{e.title}</Link>
                  {e.rating && <StarRating value={e.rating} size="small" />}
                  <SpoilerText text={e.review ?? ''} spoiler={e.reviewSpoiler} className="writing-text" />
                </div>
              </li>
            ))
            : (shown as Quote[]).map((q) => (
              <li key={q.id} className="card writing quote">
                <Link to={`/livre/${q.workId}`}><BookCover url={q.coverUrl} title={q.title} /></Link>
                <div>
                  <SpoilerText text={`« ${q.text} »`} spoiler={q.spoiler} className="writing-quote" />
                  <p className="muted small">
                    <Link to={`/livre/${q.workId}`} className="feed-book">{q.title}</Link>{quotePlace(q) ? ` · ${quotePlace(q)}` : ''}
                  </p>
                </div>
              </li>
            ))}
        </ul>
      )}
      {list.length > PREVIEW && (
        <button className="link-button" onClick={() => setAll(!all)}>{all ? 'Réduire' : `Tout voir (${list.length})`}</button>
      )}
    </section>
  )
}
