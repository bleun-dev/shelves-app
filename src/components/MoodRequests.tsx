import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCurrentUser } from '../auth/AuthContext'
import type { BookSummary } from '../books'
import { recommend, MAX_MESSAGE, type Recommendation } from '../social/recommendations'
import {
  answerRequest, closeRequest, createRequest, MAX_MOODS, MAX_REQUEST_TEXT, moodLabel, MOODS, type ReadingRequest, type RequestAnswer,
} from '../social/requests'
import { useUsers } from '../users/useUsers'
import { showToast } from '../ui/toast'
import { timeAgo } from '../utils/format'
import Avatar from './Avatar'
import BookCover from './BookCover'
import BookPicker from './BookPicker'

const Moods = ({ ids }: { ids: string[] }) => (
  <span className="mood-list">{ids.map((id) => <span key={id} className="mood">{moodLabel(id)}</span>)}</span>
)

// ---- Ta demande : la créer, ou suivre les livres proposés ----
export function MyRequest({ requests, inbox }: { requests: ReadingRequest[]; inbox: Recommendation[] }) {
  const me = useCurrentUser()
  const mine = requests.find((r) => r.uid === me.uid)
  const [open, setOpen] = useState(false)
  const [moods, setMoods] = useState<string[]>([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)

  if (mine) {
    // Les propositions rangées sous la demande ; pour les plus anciennes, celles reçues dans « Pour toi »
    const answers: RequestAnswer[] = mine.answers?.length ? mine.answers
      : inbox.filter((r) => r.requestId === mine.id).map((r) => ({
        uid: r.fromUid, workId: r.workId, title: r.title, authors: [], coverUrl: r.coverUrl, message: r.message, at: 0,
      }))
    return (
      <section className="card request-card mine">
        <p className="request-head">💭 <strong>Ton envie du moment</strong> · {timeAgo(mine.createdAt)}</p>
        <Moods ids={mine.moods} />
        {mine.text && <p className="rec-message">« {mine.text} »</p>}
        {answers.length === 0 ? (
          <p className="muted small">Tes amies ont été prévenues, leurs idées arriveront ici.</p>
        ) : (
          <AnswerList answers={answers} />
        )}
        <button className="link-button" onClick={() => closeRequest(mine.id)}>
          {answers.length > 0 ? 'J’ai trouvé mon bonheur, clore la demande' : 'Retirer ma demande'}
        </button>
      </section>
    )
  }

  if (!open) {
    return (
      <button className="btn full ask-button" onClick={() => setOpen(true)}>
        💭 Envie de quelque chose&nbsp;? Demande une reco à tes amies
      </button>
    )
  }

  const toggle = (id: string) =>
    setMoods(moods.includes(id) ? moods.filter((m) => m !== id) : moods.length < MAX_MOODS ? [...moods, id] : moods)

  async function send() {
    setSending(true)
    try {
      await createRequest(me.uid, moods, text)
      showToast('Demande envoyée à tes amies 💌')
      setOpen(false)
      setMoods([])
      setText('')
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="card request-card">
      <h2>De quoi as-tu envie&nbsp;?</h2>
      <p className="muted small">Jusqu’à {MAX_MOODS} envies.</p>
      <div className="mood-picker">
        {MOODS.map((m) => (
          <button key={m.id} className={moods.includes(m.id) ? 'chip active' : 'chip'} onClick={() => toggle(m.id)}
            disabled={!moods.includes(m.id) && moods.length >= MAX_MOODS}>
            {m.emoji} {m.label}
          </button>
        ))}
      </div>
      <label className="field">
        <span>Précise si tu veux <span className="muted small">(facultatif)</span></span>
        <textarea className="textarea" rows={2} maxLength={MAX_REQUEST_TEXT} value={text}
          placeholder="Un livre pour le train, pas trop long, avec une fin heureuse…"
          onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="row-buttons">
        <button className="btn" onClick={() => setOpen(false)}>Annuler</button>
        <button className="btn btn-primary" disabled={(moods.length === 0 && !text.trim()) || sending} onClick={send}>
          {sending ? 'Envoi…' : 'Demander'}
        </button>
      </div>
    </section>
  )
}

// Les livres proposés sous une demande, avec le nom de l'amie et son petit mot
function AnswerList({ answers }: { answers: RequestAnswer[] }) {
  const users = useUsers()
  return (
    <ul className="request-answers">
      {answers.map((a, i) => (
        <li key={`${a.uid}-${a.workId}-${i}`}>
          <Link to={`/livre/${a.workId}`}><BookCover url={a.coverUrl} title={a.title} /></Link>
          <div>
            <Link to={`/livre/${a.workId}`} className="feed-book">{a.title}</Link>
            <p className="muted small">proposé par {users.get(a.uid)?.name ?? '…'}</p>
            {a.message && <p className="rec-message small">« {a.message} »</p>}
          </div>
        </li>
      ))}
    </ul>
  )
}

// ---- Les envies de tes amies, auxquelles tu peux répondre par un livre ----
export function FriendRequests({ requests }: { requests: ReadingRequest[] }) {
  const me = useCurrentUser()
  const users = useUsers()
  const others = requests.filter((r) => r.uid !== me.uid && users.has(r.uid))
  if (others.length === 0) return null
  return (
    <section className="friend-requests">
      <h3 className="section-title">Tes amies cherchent une lecture</h3>
      {others.map((r) => <FriendRequest key={r.id} request={r} />)}
    </section>
  )
}

function FriendRequest({ request }: { request: ReadingRequest }) {
  const me = useCurrentUser()
  const friend = useUsers().get(request.uid)
  const [answering, setAnswering] = useState(false)
  const answered = request.answeredBy.includes(me.uid)
  return (
    <article className="card request-card">
      <p className="request-head">
        <Avatar avatarId={friend?.avatarId ?? 'fox'} size="small" />
        <span><strong>{friend?.name ?? '…'}</strong> a envie de… · <span className="muted">{timeAgo(request.createdAt)}</span></span>
      </p>
      <Moods ids={request.moods} />
      {request.text && <p className="rec-message">« {request.text} »</p>}
      {request.answers?.length ? <AnswerList answers={request.answers} /> : (
        <p className="muted small">
          {request.answeredBy.length === 0 ? 'Personne n’a encore proposé de livre.'
            : `${request.answeredBy.length} proposition${request.answeredBy.length > 1 ? 's' : ''}${answered ? ', dont la tienne ✓' : ''}`}
        </p>
      )}
      {answering ? (
        <AnswerPanel request={request} friendName={friend?.name ?? 'ton amie'} onDone={() => setAnswering(false)} />
      ) : (
        <button className={answered ? 'btn small-btn' : 'btn btn-primary small-btn'} onClick={() => setAnswering(true)}>
          {answered ? 'Proposer un autre livre' : '📖 Proposer un livre'}
        </button>
      )}
    </article>
  )
}

// Choisir le livre à proposer : dans ta bibliothèque (tes coups de cœur d'abord), ou parmi tous les livres
function AnswerPanel({ request, friendName, onDone }: { request: ReadingRequest; friendName: string; onDone: () => void }) {
  const me = useCurrentUser()
  const [picked, setPicked] = useState<BookSummary | null>(null)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  async function send() {
    if (!picked) return
    setSending(true)
    try {
      await recommend(me.uid, picked, [request.uid], message, 'book', request.id)
      await answerRequest(request.id, {
        uid: me.uid, workId: picked.workId, title: picked.title, authors: picked.authors.slice(0, 3),
        coverUrl: picked.coverUrl, message: message.trim() || null, at: Date.now(),
      })
      showToast(`« ${picked.title} » envoyé à ${friendName} 💌`)
      onDone()
    } finally {
      setSending(false)
    }
  }

  if (picked) {
    return (
      <div className="answer-panel">
        <div className="answer-picked">
          <BookCover url={picked.coverUrl} title={picked.title} />
          <div>
            <strong>{picked.title}</strong>
            <p className="muted small">{picked.authors.join(', ')}</p>
            <button className="link-button" onClick={() => setPicked(null)}>Changer de livre</button>
          </div>
        </div>
        <textarea className="textarea" rows={2} maxLength={MAX_MESSAGE} value={message}
          placeholder={`Pourquoi il est parfait pour ${friendName}…`} onChange={(e) => setMessage(e.target.value)} />
        <div className="row-buttons">
          <button className="btn" onClick={onDone}>Annuler</button>
          <button className="btn btn-primary" onClick={send} disabled={sending}>{sending ? 'Envoi…' : `Envoyer à ${friendName}`}</button>
        </div>
      </div>
    )
  }

  return (
    <div className="answer-panel">
      <BookPicker favoritesFirst placeholder="Un de tes livres… (titre ou auteur)"
        onPick={(b) => setPicked({ ...b, year: null })} />
      <button className="link-button" onClick={onDone}>Annuler</button>
    </div>
  )
}
