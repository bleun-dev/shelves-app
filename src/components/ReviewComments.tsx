import { useEffect, useState } from 'react'
import { useCurrentUser } from '../auth/AuthContext'
import { addComment, deleteComment, MAX_COMMENT, subscribeToComments, type Comment } from '../social/comments'
import type { UserBook } from '../shelves/types'
import { useUsers } from '../users/useUsers'
import { timeAgo } from '../utils/format'
import Avatar from './Avatar'
import SpoilerText from './SpoilerText'

// Fil de commentaires sous une critique, replié par défaut
export default function ReviewComments({ entry }: { entry: UserBook }) {
  const me = useCurrentUser()
  const users = useUsers()
  const [comments, setComments] = useState<Comment[]>([])
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [spoiler, setSpoiler] = useState(false)

  // On écoute même replié, pour afficher le nombre de commentaires
  useEffect(() => subscribeToComments(entry.uid, entry.workId, setComments), [entry.uid, entry.workId])

  async function send() {
    if (!text.trim()) return
    setSending(true)
    try {
      await addComment(me.uid, entry, text, spoiler)
      setText('')
      setSpoiler(false)
    } finally {
      setSending(false)
    }
  }

  const label = comments.length === 0 ? 'Commenter' : `💬 ${comments.length} commentaire${comments.length > 1 ? 's' : ''}`

  return (
    <div className="comments">
      <button className="link-button" onClick={() => setOpen(!open)}>
        {open ? 'Masquer' : label}
      </button>
      {open && (
        <>
          <ul className="comment-list">
            {comments.map((c) => {
              const author = users.get(c.authorUid)
              return (
                <li key={c.id} className="comment">
                  <Avatar avatarId={author?.avatarId ?? 'fox'} size="small" />
                  <div>
                    <p>
                      <strong>{author?.name ?? '…'}</strong>{' '}
                      <span className="muted small">{timeAgo(c.createdAt)}</span>
                    </p>
                    <SpoilerText text={c.text} spoiler={c.spoiler} className="comment-text" />
                    {c.authorUid === me.uid && (
                      <button className="link-button small" onClick={() => deleteComment(me.uid, entry, c.id)}>
                        Supprimer
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="comment-form">
            <input
              value={text}
              maxLength={MAX_COMMENT}
              placeholder="Ton commentaire…"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && send()}
            />
            <button className="btn btn-primary" disabled={sending || !text.trim()} onClick={send}>
              Envoyer
            </button>
          </div>
          <label className="checkbox spoiler-check">
            <input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} />
            Contient un spoiler
          </label>
        </>
      )}
    </div>
  )
}
