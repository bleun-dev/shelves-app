import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCurrentUser } from '../auth/AuthContext'
import Avatar from '../components/Avatar'
import BookCover from '../components/BookCover'
import ProgressBar from '../components/ProgressBar'
import {
  deleteBuddyRead, deleteMessage, inviteToBuddyRead, joinBuddyRead, leaveBuddyRead, sendMessage,
  subscribeToBuddyRead, subscribeToMessages, type BuddyMessage, type BuddyRead,
} from '../social/buddyReads'
import { useBookGroup } from '../shelves/useBookGroup'
import { percentOf, type UserBook } from '../shelves/types'
import { setProgress, setStatus } from '../shelves/userBooks'
import { useUsers } from '../users/useUsers'
import { timeAgo } from '../utils/format'
import { BookPageSkeleton } from '../components/Skeleton'

// Une lecture commune : la progression de chacun, et une discussion où les messages
// écrits plus loin dans le livre que là où tu en es restent cachés (pas de spoiler).
export default function BuddyReadPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const me = useCurrentUser()
  const users = useUsers()
  const [read, setRead] = useState<BuddyRead | null | undefined>(undefined)
  const [messages, setMessages] = useState<BuddyMessage[]>([])

  useEffect(() => subscribeToBuddyRead(id, setRead), [id])
  useEffect(() => subscribeToMessages(id, setMessages), [id])
  // Les entrées de tout le monde pour ce livre (toutes éditions reliées)
  const { entries } = useBookGroup(read?.workId ?? '-', null, null)

  if (read === undefined) return <BookPageSkeleton />
  if (read === null) return <p className="hint">Cette lecture commune n'existe plus.</p>

  const isMember = read.members.includes(me.uid)
  const entryOf = (uid: string) => entries.find((e) => e.uid === uid) ?? null
  const mine = entryOf(me.uid)
  const name = (uid: string) => users.get(uid)?.name ?? '…'
  const canInvite = [...users.values()].filter((u) => !read.members.includes(u.uid) && !read.invited.includes(u.uid))

  return (
    <>
      <button className="back" onClick={() => navigate(-1)}>← Retour</button>
      {/* Couverture, titre et auteur mènent à la fiche du livre */}
      <Link to={`/livre/${read.workId}`} className="book-hero buddy-hero">
        <BookCover url={read.coverUrl} title={read.title} size="medium" />
        <div>
          <p className="muted small">Lecture commune</p>
          <h1 className="book-title">{read.title}</h1>
          <p className="book-authors">{read.authors.join(', ')}</p>
        </div>
      </Link>

      <section className="card">
        <h2>Où en est chacun</h2>
        <ul className="buddy-members">
          {read.members.map((uid) => {
            const e = entryOf(uid)
            return (
              <li key={uid}>
                <Avatar avatarId={users.get(uid)?.avatarId ?? 'fox'} size="small" />
                <span className="buddy-name">{uid === me.uid ? 'Toi' : name(uid)}</span>
                <ProgressBar percent={e?.status === 'read' ? 100 : percentOf(e?.progress)}
                  label={progressLabel(e)} />
              </li>
            )
          })}
        </ul>
        {isMember && <MyProgress key={`${mine?.workId}-${mine?.status}`} read={read} mine={mine}
          knownTotal={entries.find((e) => e.progress?.total)?.progress?.total ?? null} />}
        <div className="row-buttons left">
          {!isMember && <button className="btn btn-primary" onClick={() => joinBuddyRead(read, me.uid)}>Rejoindre</button>}
          {isMember && read.createdBy !== me.uid && (
            <button className="link-button" onClick={() => leaveBuddyRead(read.id, me.uid)}>Quitter</button>
          )}
          {read.createdBy === me.uid && (
            <button className="link-button" onClick={async () => {
              if (window.confirm('Supprimer cette lecture commune ?')) {
                await deleteBuddyRead(read.id)
                navigate(-1)
              }
            }}>Supprimer</button>
          )}
        </div>
        {isMember && canInvite.length > 0 && <InviteMore read={read} friends={canInvite} />}
      </section>

      <section className="card">
        <h2>Discussion</h2>
        <p className="muted small">Les messages écrits plus loin que là où tu en es restent cachés.</p>
        <ul className="buddy-messages">
          {messages.map((m) => (
            <Message key={m.id} message={m} mine={m.authorUid === me.uid} author={users.get(m.authorUid)}
              myEntry={mine} onDelete={() => deleteMessage(read.id, m.id)} />
          ))}
        </ul>
        {isMember && <Composer readId={read.id} entry={mine} />}
      </section>
    </>
  )
}

// Ta page, modifiable directement ici. Noter une page passe le livre « En cours »
// s'il ne l'était pas encore ; « J'ai fini » le range dans « Lu ».
function MyProgress({ read, mine, knownTotal }: { read: BuddyRead; mine: UserBook | null; knownTotal: number | null }) {
  const me = useCurrentUser()
  const [page, setPage] = useState(String(mine?.progress?.page ?? ''))
  // Nombre de pages : le tien, sinon celui qu'une amie a déjà indiqué
  const [total, setTotal] = useState(String((mine?.progress?.unit === 'percent' ? null : mine?.progress?.total) ?? knownTotal ?? ''))
  const [saving, setSaving] = useState(false)
  // Pages ou % : on garde l'unité choisie sur la fiche du livre
  const percent = mine?.progress?.unit === 'percent'

  if (mine?.status === 'read') return <p className="buddy-done">🎉 Tu l’as fini&nbsp;!</p>

  const book = { workId: read.workId, title: read.title, authors: read.authors, coverUrl: read.coverUrl, year: null }
  // L'entrée à mettre à jour : la tienne (peut-être une autre édition), ou celle qu'on va créer
  const target = { uid: me.uid, workId: mine?.workId ?? read.workId, title: read.title } as UserBook

  async function save(nextPage: number) {
    const totalNumber = Number(total) > 0 ? Number(total) : null
    const clean = Math.max(0, Math.round(nextPage))
    const max = percent ? 100 : totalNumber
    setPage(String(max ? Math.min(clean, max) : clean))
    setSaving(true)
    try {
      if (mine?.status !== 'reading') await setStatus(me.uid, book, mine, 'reading')
      await setProgress(target, clean, totalNumber, percent ? 'percent' : 'pages')
    } finally {
      setSaving(false)
    }
  }

  const current = Number(page) || 0
  return (
    <div className="buddy-progress">
      <div className="progress-inputs">
        <label>
          {percent ? 'J’en suis à' : 'Je suis page'}
          <input inputMode="numeric" value={page} placeholder="0" onChange={(e) => setPage(e.target.value)}
            onBlur={() => Number(page) !== (mine?.progress?.page ?? 0) && save(current)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          {percent && '%'}
        </label>
        {!percent && <span>/</span>}
        {!percent && <label>
          <input inputMode="numeric" value={total} placeholder="?" onChange={(e) => setTotal(e.target.value)}
            onBlur={() => current > 0 && save(current)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          pages
        </label>}
      </div>
      <div className="row-buttons left">
        {(percent ? [5, 10, 25] : [10, 25, 50]).map((n) => (
          <button key={n} className="btn small-btn" disabled={saving} onClick={() => save(current + n)}>+{n}{percent ? ' %' : ''}</button>
        ))}
        <button className="btn small-btn finish-btn" disabled={saving}
          onClick={() => setStatus(me.uid, book, mine, 'read')}>J’ai fini 🎉</button>
      </div>
    </div>
  )
}

function progressLabel(e: UserBook | null) {
  if (!e) return 'pas commencé'
  if (e.status === 'read') return 'fini !'
  if (!e.progress?.page) return 'p. 0'
  return e.progress.total ? `${percentOf(e.progress)} %` : `p. ${e.progress.page}`
}

// Un message est « en avance » si son auteur était plus loin que toi quand il l'a écrit
function isAhead(m: BuddyMessage, mine: UserBook | null) {
  if (mine?.status === 'read') return false
  const myPercent = percentOf(mine?.progress)
  if (m.percent !== null && myPercent !== null) return m.percent > myPercent
  if (m.page !== null && mine?.progress?.unit !== 'percent') return m.page > (mine?.progress?.page ?? 0)
  return false
}

function Message({ message: m, mine, author, myEntry, onDelete }: {
  message: BuddyMessage; mine: boolean; author: { name: string; avatarId: string } | undefined
  myEntry: UserBook | null; onDelete: () => void
}) {
  const [revealed, setRevealed] = useState(false)
  const hidden = !mine && !revealed && isAhead(m, myEntry)
  return (
    <li className={mine ? 'buddy-message mine' : 'buddy-message'}>
      <Avatar avatarId={author?.avatarId ?? 'fox'} size="small" />
      <div className="bubble">
        <p className="small muted">
          {mine ? 'Toi' : author?.name ?? '…'}
          {m.page !== null ? ` · p. ${m.page}` : ''} · {timeAgo(m.createdAt)}
        </p>
        {hidden ? (
          <button className="link-button msg-locked" onClick={() => setRevealed(true)}>
            🔒 Écrit page {m.page}. Tu n'y es pas encore : toucher pour lire quand même
          </button>
        ) : (
          <p>{m.text}</p>
        )}
        {mine && <button className="link-button small" onClick={onDelete}>Supprimer</button>}
      </div>
    </li>
  )
}

function Composer({ readId, entry }: { readId: string; entry: UserBook | null }) {
  const me = useCurrentUser()
  const [text, setText] = useState('')
  const page = entry?.status === 'read' ? entry.progress?.total ?? null : entry?.progress?.page ?? null
  async function send() {
    if (!text.trim()) return
    await sendMessage(readId, me.uid, text, page, entry?.status === 'read' ? 100 : percentOf(entry?.progress))
    setText('')
  }
  return (
    <div className="comment-form">
      <input value={text} maxLength={1000} placeholder={page ? `Ton message (page ${page})…` : 'Ton message…'}
        onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} />
      <button className="btn btn-primary" disabled={!text.trim()} onClick={send}>Envoyer</button>
    </div>
  )
}

function InviteMore({ read, friends }: { read: BuddyRead; friends: { uid: string; name: string; avatarId: string }[] }) {
  const [open, setOpen] = useState(false)
  if (!open) return <button className="link-button" onClick={() => setOpen(true)}>+ Inviter d'autres amis</button>
  return (
    <ul className="friend-picker">
      {friends.map((f) => (
        <li key={f.uid}>
          <button className="btn small-btn" onClick={() => inviteToBuddyRead(read.id, [f.uid])}>
            <Avatar avatarId={f.avatarId} size="small" /> Inviter {f.name}
          </button>
        </li>
      ))}
    </ul>
  )
}
