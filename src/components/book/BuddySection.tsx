import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCurrentUser } from '../../auth/AuthContext'
import type { BookSummary } from '../../books'
import {
  createBuddyRead, joinBuddyRead, subscribeToBuddyReadsForBook, type BuddyRead,
} from '../../social/buddyReads'
import { useUsers } from '../../users/useUsers'
import { celebrate } from '../../ui/celebrate'
import { BooksIcon } from '../../ui/icons'
import Avatar from '../Avatar'

// Les lectures communes de ce livre, et le bouton pour en lancer une
export default function BuddySection({ book, workIds }: {
  book: BookSummary & { subjects?: string[]; pageCount?: number | null }
  workIds: string[]
}) {
  const me = useCurrentUser()
  const users = useUsers()
  const navigate = useNavigate()
  const [reads, setReads] = useState<BuddyRead[]>([])
  const [picking, setPicking] = useState(false)
  const [invited, setInvited] = useState<string[]>([])
  const friends = [...users.values()].filter((u) => u.uid !== me.uid)

  const ids = workIds.join(',')
  useEffect(() => subscribeToBuddyReadsForBook(ids.split(','), setReads), [ids])

  async function start() {
    // Le livre rejoint « À lire » s'il n'était pas déjà dans ta bibliothèque
    const id = await createBuddyRead(me.uid, book, invited)
    celebrate({ title: 'Lecture commune lancée !', subtitle: book.title, art: <BooksIcon size={70} />, falling: 'heart' })
    navigate(`/lecture-commune/${id}`)
  }

  async function join(read: BuddyRead) {
    await joinBuddyRead(read, me.uid)
    navigate(`/lecture-commune/${read.id}`)
  }

  return (
    <section className="card">
      <h2>Lecture commune</h2>
      {reads.length > 0 && (
        <ul className="buddy-list">
          {reads.map((r) => (
            <li key={r.id}>
              <span className="avatars">
                {r.members.map((uid) => <Avatar key={uid} avatarId={users.get(uid)?.avatarId ?? 'fox'} size="small" />)}
              </span>
              <span className="small">{r.members.map((uid) => users.get(uid)?.name ?? '…').join(', ')}</span>
              {r.members.includes(me.uid) ? (
                <Link className="btn small-btn" to={`/lecture-commune/${r.id}`}>Ouvrir</Link>
              ) : (
                <button className="btn small-btn" onClick={() => join(r)}>Rejoindre</button>
              )}
            </li>
          ))}
        </ul>
      )}
      {picking ? (
        <>
          <p className="muted small">Qui veux-tu inviter ?</p>
          <ul className="friend-picker">
            {friends.map((f) => (
              <li key={f.uid}>
                <label>
                  <input type="checkbox" checked={invited.includes(f.uid)}
                    onChange={() => setInvited(invited.includes(f.uid) ? invited.filter((u) => u !== f.uid) : [...invited, f.uid])} />
                  <Avatar avatarId={f.avatarId} size="small" /> {f.name}
                </label>
              </li>
            ))}
          </ul>
          <div className="row-buttons">
            <button className="btn" onClick={() => setPicking(false)}>Annuler</button>
            <button className="btn btn-primary" disabled={invited.length === 0} onClick={start}>Lancer</button>
          </div>
        </>
      ) : (
        <button className="link-button" onClick={() => setPicking(true)}>📖 Lancer une lecture commune</button>
      )}
    </section>
  )
}
