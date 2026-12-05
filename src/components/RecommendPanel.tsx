import { useState } from 'react'
import { useCurrentUser } from '../auth/AuthContext'
import type { BookSummary } from '../books'
import { MAX_MESSAGE, recommend } from '../social/recommendations'
import { STATUS_LABELS, type UserBook } from '../shelves/types'
import { useUsers } from '../users/useUsers'
import Avatar from './Avatar'
import { celebrate } from '../ui/celebrate'
import { GiftIcon } from '../ui/icons'

type Props = { book: BookSummary; entries: UserBook[] }

// « Recommander à un ami » : choisir un ou plusieurs amis + un message facultatif
export default function RecommendPanel({ book, entries }: Props) {
  const me = useCurrentUser()
  const friends = [...useUsers().values()].filter((u) => u.uid !== me.uid)
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')

  function toggle(uid: string) {
    setSelected(selected.includes(uid) ? selected.filter((u) => u !== uid) : [...selected, uid])
  }

  async function send() {
    setState('sending')
    try {
      await recommend(me.uid, book, selected, message)
      setState('sent')
      celebrate({ title: 'Recommandation envoyée !', subtitle: book.title, art: <GiftIcon size={80} />, falling: 'heart' })
      setSelected([])
      setMessage('')
    } catch (error) {
      console.error(error)
      setState('idle')
    }
  }

  if (!open) {
    return (
      <button className="btn full" onClick={() => { setOpen(true); setState('idle') }}>
        🎁 Recommander à un ami
      </button>
    )
  }

  return (
    <section className="card">
      <h2>Recommander ce livre</h2>
      {state === 'sent' ? (
        <>
          <p>Recommandation envoyée ✓</p>
          <button className="btn" onClick={() => setOpen(false)}>Fermer</button>
        </>
      ) : friends.length === 0 ? (
        <p className="muted">Aucun ami n'est encore inscrit.</p>
      ) : (
        <>
          <ul className="friend-picker">
            {friends.map((f) => {
              // Montre si l'ami a déjà ce livre, pour éviter de lui recommander un livre lu
              const has = entries.find((e) => e.uid === f.uid)
              return (
                <li key={f.uid}>
                  <label>
                    <input type="checkbox" checked={selected.includes(f.uid)} onChange={() => toggle(f.uid)} />
                    <Avatar avatarId={f.avatarId} size="small" />
                    <span>{f.name}</span>
                    {has && <span className="pill">{STATUS_LABELS[has.status]}</span>}
                  </label>
                </li>
              )
            })}
          </ul>
          <label className="field">
            <span>Ton petit mot</span>
            <textarea
              className="textarea"
              rows={3}
              maxLength={MAX_MESSAGE}
              value={message}
              placeholder="Pourquoi ce livre est fait pour elle ou lui…"
              onChange={(e) => setMessage(e.target.value)}
            />
          </label>
          <div className="row-buttons">
            <button className="btn" onClick={() => setOpen(false)}>Annuler</button>
            <button className="btn btn-primary" disabled={selected.length === 0 || state === 'sending'} onClick={send}>
              {state === 'sending' ? 'Envoi…' : 'Envoyer'}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
