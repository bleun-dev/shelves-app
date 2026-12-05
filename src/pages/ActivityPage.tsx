import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCurrentUser } from '../auth/AuthContext'
import Avatar from '../components/Avatar'
import BookCover from '../components/BookCover'
import PageHeader from '../components/PageHeader'
import StarRating from '../components/StarRating'
import Reactions from '../components/Reactions'
import SpoilerText from '../components/SpoilerText'
import { react } from '../social/reactions'
import {
  joinBuddyRead, subscribeToInvitations, subscribeToMyBuddyReads, type BuddyRead,
} from '../social/buddyReads'
import { subscribeToFeed } from '../activity/activities'
import type { Activity } from '../activity/types'
import type { Status } from '../shelves/types'
import { useUsers, type UserProfile } from '../users/useUsers'
import { timeAgo } from '../utils/format'
import { FeedSkeleton } from '../components/Skeleton'
import { FriendRequests } from '../components/MoodRequests'
import { useOpenRequests } from '../social/requests'
import { PostCard, PostComposer } from '../components/Posts'
import { subscribeToPosts, type Post } from '../social/posts'

const STATUS_VERBS: Record<Status, string> = {
  to_read: 'veut lire',
  reading: 'a commencé',
  read: 'a terminé',
  abandoned: 'a abandonné',
}

export default function ActivityPage() {
  const me = useCurrentUser()
  const users = useUsers()
  const [activities, setActivities] = useState<Activity[] | null>(null)

  const [myReads, setMyReads] = useState<BuddyRead[]>([])
  const [invitations, setInvitations] = useState<BuddyRead[]>([])

  useEffect(() => subscribeToFeed(setActivities), [])
  const [posts, setPosts] = useState<Post[]>([])
  useEffect(() => subscribeToPosts(setPosts), [])
  useEffect(() => subscribeToMyBuddyReads(me.uid, setMyReads), [me.uid])
  useEffect(() => subscribeToInvitations(me.uid, setInvitations), [me.uid])

  const friends = [...users.values()].filter((u) => u.uid !== me.uid)
  // Le fil : les activités de tes amies et les posts de tout le monde (les tiens aussi), du plus récent au plus ancien
  // Les « veut lire » d'une même amie le même jour sont regroupés en une seule carte
  const fromFriends = (activities ?? []).filter((a) => a.actorUid !== me.uid)
  const { groups, others } = groupWantToRead(fromFriends)
  const feed = [
    ...others.map((a) => ({ kind: 'activity' as const, at: a.createdAt.toMillis(), a })),
    ...groups.map((g) => ({ kind: 'group' as const, at: g.at, g })),
    ...posts.filter((p) => p.createdAt).map((p) => ({ kind: 'post' as const, at: p.createdAt.toMillis(), p })),
  ].sort((x, y) => y.at - x.at)

  const requests = useOpenRequests()

  return (
    <>
      <PageHeader title="Activité" subtitle="Ce que lisent tes amis" />

      {friends.length > 0 && (
        <div className="friends-row">
          {friends.map((f) => (
            <Link key={f.uid} to={`/ami/${f.uid}`} className="friend-chip">
              <Avatar avatarId={f.avatarId} />
              <span>{f.name}</span>
            </Link>
          ))}
        </div>
      )}

      <PostComposer />
      {requests && <FriendRequests requests={requests} />}

      {(invitations.length > 0 || myReads.length > 0) && (
        <section className="card">
          <h2>Lectures communes</h2>
          <ul className="buddy-list">
            {invitations.map((r) => (
              <li key={r.id} className="buddy-invite">
                <BookCover url={r.coverUrl} title={r.title} />
                <span className="small">
                  <strong>{users.get(r.createdBy)?.name ?? '…'}</strong> t'invite à lire <strong>{r.title}</strong>
                </span>
                <button className="btn btn-primary small-btn" onClick={() => joinBuddyRead(r, me.uid)}>Rejoindre</button>
              </li>
            ))}
            {myReads.map((r) => (
              <li key={r.id}>
                <BookCover url={r.coverUrl} title={r.title} />
                <span className="small"><strong>{r.title}</strong><br />
                  avec {r.members.filter((u) => u !== me.uid).map((u) => users.get(u)?.name ?? '…').join(', ') || 'personne pour l\'instant'}
                </span>
                <Link className="btn small-btn" to={`/lecture-commune/${r.id}`}>Ouvrir</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {activities === null ? (
        <FeedSkeleton />
      ) : feed.length === 0 ? (
        <p className="hint">Rien de neuf pour l'instant. Invite tes amis !</p>
      ) : (
        <ul className="feed">
          {feed.map((item) => item.kind === 'post'
            ? <PostCard key={`post-${item.p.id}`} post={item.p} />
            : item.kind === 'group'
              ? <WantToReadGroup key={item.g.key} group={item.g} users={users} myUid={me.uid} />
              : <FeedItem key={item.a.id} activity={item.a} users={users} myUid={me.uid} />)}
        </ul>
      )}
    </>
  )
}

function FeedItem({ activity: a, users, myUid }: {
  activity: Activity; users: Map<string, UserProfile>; myUid: string
}) {
  const actor = users.get(a.actorUid)
  const target = users.get(a.targetUid ?? '')?.name ?? '…'
  const book = <Link to={`/livre/${a.workId}`} className="feed-book">{a.title}</Link>

  let action: React.ReactNode
  switch (a.type) {
    case 'status':
      action = <>{a.status ? STATUS_VERBS[a.status] : 'a ajouté'} {book}</>
      break
    case 'rating':
      action = <>a noté {book} <StarRating value={a.rating} size="small" /></>
      break
    case 'review':
      action = <>a écrit une critique de {book}</>
      break
    case 'comment':
      action =
        a.targetUid === a.actorUid ? <>a répondu sous sa critique de {book}</>
        : a.targetUid === myUid ? <>a commenté ta critique de {book}</>
        : <>a commenté la critique de {target} sur {book}</>
      break
    case 'quote':
      action = <>a noté une citation de {book}{a.page ? ` (p. ${a.page})` : ''}</>
      break
    case 'buddy':
      action = <>a lancé une lecture commune de {book}</>
      break
    case 'recommendation':
      action = a.targetUid === myUid
        ? <>t'a recommandé {book}</>
        : <>a recommandé {book} à {target}</>
      break
  }

  return (
    <li className="feed-item">
      <Link to={`/ami/${a.actorUid}`}>
        <Avatar avatarId={actor?.avatarId ?? 'fox'} />
      </Link>
      <div className="feed-body">
        <p>
          <strong>{actor?.name ?? '…'}</strong> {action}
        </p>
        {a.text && <SpoilerText text={`« ${a.text} »`} spoiler={a.spoiler} className="feed-quote" />}
        <p className="muted small">{timeAgo(a.createdAt)}</p>
        <Reactions
          reactions={a.reactions}
          myUid={myUid}
          names={(uid) => users.get(uid)?.name ?? '…'}
          onReact={(emoji) => react('activities', a.id, myUid, emoji)}
        />
      </div>
      <Link to={`/livre/${a.workId}`}>
        <BookCover url={a.coverUrl} title={a.title} />
      </Link>
    </li>
  )
}

// ---- « Veut lire » regroupés ----
// Une amie qui ajoute plusieurs livres à sa pile le même jour : une seule carte avec les couvertures,
// au lieu d'une ligne par livre. Un seul ajout ce jour-là reste une ligne normale.
type WantToRead = { key: string; actorUid: string; at: number; books: Activity[] }

function groupWantToRead(list: Activity[]) {
  const byDay = new Map<string, WantToRead>()
  const others: Activity[] = []
  for (const a of list) {
    if (a.type !== 'status' || a.status !== 'to_read') {
      others.push(a)
      continue
    }
    const d = a.createdAt.toDate()
    const key = `${a.actorUid}_${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
    const group = byDay.get(key) ?? { key, actorUid: a.actorUid, at: 0, books: [] }
    group.books.push(a)
    group.at = Math.max(group.at, a.createdAt.toMillis())
    byDay.set(key, group)
  }
  const groups: WantToRead[] = []
  for (const g of byDay.values()) {
    if (g.books.length === 1) others.push(g.books[0])
    else groups.push({ ...g, books: g.books.sort((x, y) => y.createdAt.toMillis() - x.createdAt.toMillis()) })
  }
  return { groups, others }
}

const SHOWN_COVERS = 6

function WantToReadGroup({ group, users, myUid }: { group: WantToRead; users: Map<string, UserProfile>; myUid: string }) {
  const [all, setAll] = useState(false)
  const actor = users.get(group.actorUid)
  const latest = group.books[0]
  const books = all ? group.books : group.books.slice(0, SHOWN_COVERS)
  return (
    <li className="feed-item">
      <Link to={`/ami/${group.actorUid}`}><Avatar avatarId={actor?.avatarId ?? 'fox'} /></Link>
      <div className="feed-body">
        <p><strong>{actor?.name ?? '…'}</strong> a ajouté {group.books.length} livres à sa pile « À lire »</p>
        <div className="group-covers">
          {books.map((a) => (
            <Link key={a.id} to={`/livre/${a.workId}`} className="group-cover" title={a.title}>
              <BookCover url={a.coverUrl} title={a.title} />
            </Link>
          ))}
          {group.books.length > SHOWN_COVERS && (
            <button className="group-more" onClick={() => setAll(!all)}>
              {all ? 'Réduire' : `+${group.books.length - SHOWN_COVERS}`}
            </button>
          )}
        </div>
        <p className="muted small">{timeAgo(latest.createdAt)}</p>
        {/* Les réactions vont sur l'ajout le plus récent du groupe */}
        <Reactions reactions={latest.reactions} myUid={myUid} names={(uid) => users.get(uid)?.name ?? '…'}
          onReact={(emoji) => react('activities', latest.id, myUid, emoji)} />
      </div>
    </li>
  )
}
