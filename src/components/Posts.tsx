import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCurrentUser } from '../auth/AuthContext'
import {
  addReply, createPost, deletePost, deleteReply, MAX_OPTIONS, MAX_POST, MAX_REPLY, POST_PROMPTS, reactToPost,
  subscribeToReplies, vote, type BookRef, type PollOption, type Post, type Reply,
} from '../social/posts'
import { useUsers } from '../users/useUsers'
import { showToast } from '../ui/toast'
import { timeAgo } from '../utils/format'
import Avatar from './Avatar'
import BookCover from './BookCover'
import BookPicker, { type PickedBook } from './BookPicker'
import Reactions from './Reactions'

const toRef = (e: PickedBook): BookRef => ({ workId: e.workId, title: e.title, coverUrl: e.coverUrl })
const newId = () => Math.random().toString(36).slice(2, 8)

// ---- Écrire un post : un mot, un livre joint, un sondage ----
export function PostComposer() {
  const me = useCurrentUser()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [book, setBook] = useState<BookRef | null>(null)
  const [mode, setMode] = useState<'none' | 'book' | 'poll'>('none')
  const [options, setOptions] = useState<PollOption[]>([{ id: newId(), label: '' }, { id: newId(), label: '' }])
  const [sending, setSending] = useState(false)

  if (!open) {
    return <button className="btn full ask-button" onClick={() => setOpen(true)}>✍️ Publier un mot ou un sondage</button>
  }

  const filled = options.filter((o) => o.label.trim())
  const canSend = text.trim().length > 0 && (mode !== 'poll' || filled.length >= 2)

  function toggleBookOption(e: PickedBook) {
    if (options.some((o) => o.workId === e.workId)) {
      const rest = options.filter((o) => o.workId !== e.workId)
      setOptions(rest.length >= 2 ? rest : [...rest, { id: newId(), label: '' }])
      return
    }
    const empty = options.findIndex((o) => !o.label.trim())
    const option: PollOption = { id: newId(), label: e.title, workId: e.workId, coverUrl: e.coverUrl }
    if (empty >= 0) setOptions(options.map((o, i) => (i === empty ? option : o)))
    else if (options.length < MAX_OPTIONS) setOptions([...options, option])
  }

  async function send() {
    setSending(true)
    try {
      await createPost(me.uid, text, mode === 'book' ? book : null, mode === 'poll' ? filled.map((o) => ({ ...o, label: o.label.trim() })) : null)
      showToast('Publié ✨')
      setOpen(false)
      setText('')
      setBook(null)
      setMode('none')
      setOptions([{ id: newId(), label: '' }, { id: newId(), label: '' }])
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="card composer">
      <textarea className="textarea" rows={3} maxLength={MAX_POST} value={text} autoFocus
        placeholder="Quoi de neuf côté lecture ?" onChange={(e) => setText(e.target.value)} />
      <div className="prompt-chips">
        {POST_PROMPTS.map((p) => <button key={p} className="chip" onClick={() => setText(p)}>{p}</button>)}
      </div>

      <div className="segmented composer-mode">
        <button className={mode === 'none' ? 'active' : ''} onClick={() => setMode('none')}>Texte</button>
        <button className={mode === 'book' ? 'active' : ''} onClick={() => setMode('book')}>📖 Avec un livre</button>
        <button className={mode === 'poll' ? 'active' : ''} onClick={() => setMode('poll')}>📊 Sondage</button>
      </div>

      {mode === 'book' && (
        book ? (
          <div className="answer-picked">
            <BookCover url={book.coverUrl} title={book.title} />
            <div><strong>{book.title}</strong><br /><button className="link-button" onClick={() => setBook(null)}>Changer de livre</button></div>
          </div>
        ) : (
          <BookPicker onPick={(b) => setBook(toRef(b))} />
        )
      )}

      {mode === 'poll' && (
        <div className="poll-editor">
          {options.map((o, i) => (
            <div key={o.id} className="poll-option-input">
              {o.workId && <BookCover url={o.coverUrl ?? null} title={o.label} />}
              <input value={o.label} maxLength={120} placeholder={`Choix ${i + 1}`}
                onChange={(e) => setOptions(options.map((x) => (x.id === o.id ? { ...x, label: e.target.value, workId: undefined, coverUrl: undefined } : x)))} />
              {options.length > 2 && <button className="link-button" aria-label="Retirer" onClick={() => setOptions(options.filter((x) => x.id !== o.id))}>✕</button>}
            </div>
          ))}
          {options.length < MAX_OPTIONS && (
            <button className="link-button" onClick={() => setOptions([...options, { id: newId(), label: '' }])}>+ Ajouter un choix</button>
          )}
          <p className="muted small">… ou choisis des livres (touche-les à nouveau pour les retirer)&nbsp;:</p>
          <BookPicker onPick={toggleBookOption} picked={options.flatMap((o) => (o.workId ? [o.workId] : []))} />
        </div>
      )}

      <div className="row-buttons">
        <button className="btn" onClick={() => setOpen(false)}>Annuler</button>
        <button className="btn btn-primary" disabled={!canSend || sending} onClick={send}>{sending ? 'Envoi…' : 'Publier'}</button>
      </div>
    </section>
  )
}

// ---- Un post dans le fil ----
export function PostCard({ post }: { post: Post }) {
  const me = useCurrentUser()
  const users = useUsers()
  const author = users.get(post.uid)
  const [showReplies, setShowReplies] = useState(false)
  const [menu, setMenu] = useState(false)
  const name = (uid: string) => users.get(uid)?.name ?? '…'

  const votes = Object.entries(post.votes ?? {})
  const myVote = post.votes?.[me.uid] ?? null

  return (
    <li className="feed-item post">
      <Link to={`/ami/${post.uid}`}><Avatar avatarId={author?.avatarId ?? 'fox'} /></Link>
      <div className="feed-body">
        <div className="post-head">
          <p><strong>{author?.name ?? '…'}</strong>{post.poll ? ' a lancé un sondage' : ''}
            <span className="muted small"> · {timeAgo(post.createdAt)}</span></p>
          {/* Seule l'autrice voit ce menu : pour retirer un post publié par erreur */}
          {post.uid === me.uid && (
            <span className="post-menu">
              <button className="post-more" aria-label="Options du post" onClick={() => setMenu(!menu)}>⋯</button>
              {menu && (
                <span className="post-menu-list">
                  <button onClick={() => { setMenu(false); if (window.confirm('Supprimer ce post ?')) deletePost(post.id) }}>🗑️ Supprimer le post</button>
                </span>
              )}
            </span>
          )}
        </div>
        <p className="post-text">{post.text}</p>

        {post.book && (
          <Link to={`/livre/${post.book.workId}`} className="post-book">
            <BookCover url={post.book.coverUrl} title={post.book.title} />
            <span className="feed-book">{post.book.title}</span>
          </Link>
        )}

        {post.poll && (
          <ul className="poll">
            {post.poll.map((o) => {
              const voters = votes.filter(([, v]) => v === o.id).map(([uid]) => uid)
              const percent = votes.length ? Math.round((voters.length / votes.length) * 100) : 0
              return (
                <li key={o.id}>
                  <button className={myVote === o.id ? 'poll-choice mine' : 'poll-choice'}
                    title={voters.map(name).join(', ')}
                    onClick={() => vote(post.id, me.uid, myVote === o.id ? null : o.id)}>
                    <span className="poll-fill" style={{ width: `${myVote || votes.length ? percent : 0}%` }} />
                    {o.coverUrl !== undefined && o.workId && <BookCover url={o.coverUrl ?? null} title={o.label} />}
                    <span className="poll-label">{myVote === o.id ? '✓ ' : ''}{o.label}</span>
                    {votes.length > 0 && <span className="poll-count">{percent} %</span>}
                  </button>
                </li>
              )
            })}
            <li className="muted small">{votes.length} vote{votes.length > 1 ? 's' : ''}{myVote ? ' · touche ton choix pour l’annuler' : ' · touche un choix pour voter'}</li>
          </ul>
        )}

        <div className="post-actions">
          <Reactions reactions={post.reactions} myUid={me.uid} names={name}
            onReact={(emoji) => reactToPost(post.id, me.uid, emoji)} />
          <button className="link-button" onClick={() => setShowReplies(!showReplies)}>
            💬 {post.replyCount > 0 ? `${post.replyCount} réponse${post.replyCount > 1 ? 's' : ''}` : 'Répondre'}
          </button>
        </div>
      </div>
      {/* Les réponses prennent toute la largeur de la carte (plus lisible sur téléphone) */}
      {showReplies && <Replies post={post} />}
    </li>
  )
}

function Replies({ post }: { post: Post }) {
  const me = useCurrentUser()
  const users = useUsers()
  const [replies, setReplies] = useState<Reply[]>([])
  const [text, setText] = useState('')
  useEffect(() => subscribeToReplies(post.id, setReplies), [post.id])

  async function send() {
    if (!text.trim()) return
    const value = text
    setText('')
    await addReply(post, me.uid, value)
  }

  return (
    <div className="replies">
      {replies.map((r) => {
        const who = users.get(r.uid)
        return (
          <div key={r.id} className="reply">
            <Avatar avatarId={who?.avatarId ?? 'fox'} size="small" />
            <div className="reply-bubble">
              <p className="reply-meta"><strong>{who?.name ?? '…'}</strong> · {timeAgo(r.createdAt)}</p>
              <p className="reply-text">{r.text}</p>
            </div>
            {(r.uid === me.uid || post.uid === me.uid) && (
              <button className="reply-delete" aria-label="Supprimer la réponse"
                onClick={() => window.confirm('Supprimer cette réponse ?') && deleteReply(post, r.id)}>🗑️</button>
            )}
          </div>
        )
      })}
      <form className="reply-input" onSubmit={(e) => { e.preventDefault(); send() }}>
        <input value={text} maxLength={MAX_REPLY} placeholder="Ta réponse…" onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary small-btn" type="submit" disabled={!text.trim()}>Envoyer</button>
      </form>
    </div>
  )
}
