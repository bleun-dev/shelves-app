import { useEffect, useState } from 'react'
import { useCurrentUser } from '../../auth/AuthContext'
import type { BookSummary } from '../../books'
import { addQuote, deleteQuote, MAX_QUOTE, quotePlace, subscribeToQuotes, type Quote } from '../../social/quotes'
import { isPercent, type Progress } from '../../shelves/types'
import { useUsers } from '../../users/useUsers'
import Avatar from '../Avatar'
import SpoilerText from '../SpoilerText'

// Les passages que toi et tes amis avez notés dans ce livre (toutes éditions reliées)
// La page dépend de l'édition (poche, grand format, VO, liseuse…) : on peut donner
// « page / nombre de pages » (le % se calcule tout seul) ou directement un pourcentage.
export default function QuotesSection({ book, workIds, progress, pageCount }: {
  book: BookSummary; workIds: string[]; progress: Progress | null; pageCount: number | null
}) {
  const me = useCurrentUser()
  const users = useUsers()
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [unit, setUnit] = useState<'pages' | 'percent'>(isPercent(progress) ? 'percent' : 'pages')
  const [page, setPage] = useState('')
  const [total, setTotal] = useState(() => {
    const t = !isPercent(progress) && progress?.total ? progress.total : pageCount
    return t ? String(t) : ''
  })
  const [spoiler, setSpoiler] = useState(false)

  const ids = workIds.join(',')
  useEffect(() => subscribeToQuotes(ids.split(','), setQuotes), [ids])

  async function save() {
    if (!text.trim()) return
    const n = Math.round(Number(page.replace(',', '.')))
    const position: Progress | null = !(n > 0) ? null
      : unit === 'percent' ? { page: Math.min(100, n), total: 100, unit: 'percent' }
      : { page: n, total: Number(total) > 0 ? Number(total) : null, unit: 'pages' }
    await addQuote(me.uid, book, text, position, spoiler)
    setText('')
    setPage('')
    setSpoiler(false)
    setOpen(false)
  }

  return (
    <section className="card">
      <h2>Citations</h2>
      {quotes.length === 0 && !open && <p className="muted small">Aucune citation pour l'instant.</p>}
      <ul className="quotes">
        {quotes.map((q) => (
          <li key={q.id} className="quote">
            <SpoilerText text={`« ${q.text} »`} spoiler={q.spoiler} className="quote-text" />
            <p className="muted small quote-meta">
              <Avatar avatarId={users.get(q.uid)?.avatarId ?? 'fox'} size="small" />
              {users.get(q.uid)?.name ?? '…'}{quotePlace(q) ? ` · ${quotePlace(q)}` : ''}
              {q.uid === me.uid && (
                <button className="link-button small" onClick={() => deleteQuote(me.uid, q.id)}>Supprimer</button>
              )}
            </p>
          </li>
        ))}
      </ul>
      {open ? (
        <div className="review-form">
          <textarea rows={3} maxLength={MAX_QUOTE} value={text} placeholder="Le passage qui t'a marqué…"
            onChange={(e) => setText(e.target.value)} />
          <div className="quote-place">
            <div className="segmented unit-switch">
              <button className={unit === 'pages' ? 'active' : ''} onClick={() => setUnit('pages')}>Page</button>
              <button className={unit === 'percent' ? 'active' : ''} onClick={() => setUnit('percent')}>%</button>
            </div>
            {unit === 'pages' ? (
              <span className="progress-inputs">
                <label>p. <input inputMode="numeric" value={page} placeholder={progress && !isPercent(progress) && progress.page ? String(progress.page) : ''}
                  onChange={(e) => setPage(e.target.value)} /></label>
                <span>/</span>
                <label><input inputMode="numeric" value={total} placeholder="?" onChange={(e) => setTotal(e.target.value)} /> pages</label>
                {Number(page) > 0 && Number(total) > 0 && (
                  <span className="muted small">= {Math.min(100, Math.round((Number(page) / Number(total)) * 100))} %</span>
                )}
              </span>
            ) : (
              <span className="progress-inputs">
                <label><input inputMode="numeric" value={page} placeholder={isPercent(progress) && progress?.page ? String(progress.page) : ''}
                  onChange={(e) => setPage(e.target.value)} /> %</label>
              </span>
            )}
          </div>
          <p className="muted small quote-place-hint">
            {unit === 'pages'
              ? 'Avec le nombre de pages de ton édition, tes amies qui ont une autre édition voient aussi le %.'
              : 'Pratique sur liseuse ou en livre audio.'}
          </p>
          <label className="checkbox">
            <input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} /> Spoiler
          </label>
          <div className="row-buttons">
            <button className="btn" onClick={() => setOpen(false)}>Annuler</button>
            <button className="btn btn-primary" disabled={!text.trim()} onClick={save}>Enregistrer</button>
          </div>
        </div>
      ) : (
        <button className="link-button" onClick={() => setOpen(true)}>+ Ajouter une citation</button>
      )}
    </section>
  )
}
