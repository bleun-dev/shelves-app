import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCurrentUser } from '../auth/AuthContext'
import Avatar from '../components/Avatar'
import BookCarousel, { type QuickActions } from '../components/BookCarousel'
import BookCover from '../components/BookCover'
import Reactions from '../components/Reactions'
import PageHeader from '../components/PageHeader'
import { deleteRecommendation, markAsRead, reactToRecommendation, useInbox, useSent, type Recommendation } from '../social/recommendations'
import { lendTo, restoreEntry, setStatus } from '../shelves/userBooks'
import { formatRating, STATUS_LABELS, type UserBook } from '../shelves/types'
import { useUserEntries } from '../shelves/useUserEntries'
import { dislikesOf, friendPicks as computeFriendPicks, useDiscoverSuggestions, useSharedToRead } from '../suggestions/useSuggestions'
import { useAllRatings } from '../suggestions/useGroupRankings'
import { bookKeyOf } from '../books/combine'
import type { BookSummary } from '../books'
import { dismissBook, undismissBook, useUsers } from '../users/useUsers'
import { showToast } from '../ui/toast'
import { timeAgo } from '../utils/format'
import { FriendRequests, MyRequest } from '../components/MoodRequests'
import { useOpenRequests } from '../social/requests'
import { CarouselSkeleton, FeedSkeleton } from '../components/Skeleton'
import MoodPicker from '../components/MoodPicker'
import { useMoodRows, useRecentGenre } from '../suggestions/mood'

export default function ForYouPage() {
  const me = useCurrentUser()
  const users = useUsers()
  const { items, loading } = useInbox(me.uid)
  const requests = useOpenRequests()
  const { entries: mine, loading: mineLoading } = useUserEntries(me.uid)
  // Moment d'ouverture de la page : ce qui a été marqué « lu » depuis reste en surbrillance
  const [openedAt] = useState(() => Date.now())

  // Dès qu'on voit la page, les recommandations non lues passent en lues (le badge disparaît)
  useEffect(() => {
    markAsRead(items.filter((r) => !r.readAt).map((r) => r.id)).catch(console.error)
  }, [items])

  const myBooks = new Map(mine.map((e) => [e.workId, e]))
  const rated = useAllRatings()
  const friendPicks = computeFriendPicks(me.uid, mine, rated, dislikesOf(mine))
  const discover = useDiscoverSuggestions(mine, !mineLoading)
  const shared = useSharedToRead(me.uid)
  const name = (uid: string) => users.get(uid)?.name ?? '…'
  const profile = users.get(me.uid)
  const moodGenres = profile?.moodGenres ?? []

  // « Pas pour moi » : la suggestion disparaît de toutes les rangées (toutes éditions)
  const dismissed = new Set(users.get(me.uid)?.dismissed ?? [])
  const visible = (book: BookSummary) => !dismissed.has(bookKeyOf(book.title, book.authors))
  function dismiss(book: BookSummary) {
    const key = bookKeyOf(book.title, book.authors)
    dismissBook(me.uid, key)
    showToast(`« ${book.title} » ne te sera plus proposé`, { label: 'Annuler', run: () => undismissBook(me.uid, key) })
  }
  // Ranger une suggestion sans ouvrir sa fiche, avec « Annuler » au cas où
  async function shelve(book: BookSummary, status: 'to_read' | 'read') {
    const previous = myBooks.get(book.workId) ?? null
    await setStatus(me.uid, book, previous, status)
    showToast(status === 'read' ? `« ${book.title} » rangé dans « Lu »` : `« ${book.title} » ajouté à « À lire »`, {
      label: 'Annuler',
      run: () => restoreEntry(me.uid, book.workId, previous),
    })
  }
  const actions: QuickActions = {
    onToRead: (book) => shelve(book, 'to_read'),
    onRead: (book) => shelve(book, 'read'),
    onDismiss: dismiss,
  }

  // L'envie du moment : une rangée par genre choisi, et tes coups de cœur à relire
  const suggestedGenre = useRecentGenre(mine, moodGenres)
  const moodRows = useMoodRows({
    myUid: me.uid, mine, rated, chosen: moodGenres, language: profile?.language ?? 'fr',
    dislikes: dislikesOf(mine), hidden: (book) => !visible(book), nameOf: name,
  })

  return (
    <>
      <PageHeader title="Pour toi" subtitle="Ce que tes amis te recommandent" />

      {/* « Envie de… » : ta demande en cours, puis celles de tes amies */}
      {requests && <MyRequest requests={requests} inbox={items} />}
      {requests && <FriendRequests requests={requests} />}

      {loading ? (
        <FeedSkeleton count={2} />
      ) : items.length === 0 ? (
        <p className="hint">Aucune recommandation reçue pour l'instant.</p>
      ) : (
        <ul className="inbox">
          {items.map((r) => (
            <InboxItem
              key={r.id}
              rec={r}
              fresh={!r.readAt || r.readAt.toMillis() >= openedAt}
              sender={users.get(r.fromUid)}
              myEntry={myBooks.get(r.workId) ?? null}
              myUid={me.uid}
            />
          ))}
        </ul>
      )}

      <h2 className="section-title big">Suggestions</h2>
      {profile && (
        <MoodPicker uid={me.uid} chosen={moodGenres} suggested={suggestedGenre}
          myRequest={requests?.find((r) => r.uid === me.uid) ?? null} />
      )}
      {moodRows === null && <CarouselSkeleton />}
      {moodRows?.map((row) => (
        <div key={row.genre.id} className="mood-rows">
          <BookCarousel title={`Envie de ${row.genre.label.toLowerCase()}`} actions={actions}
            hint="Ta pile « À lire » d’abord, puis les coups de cœur de tes amies et des découvertes."
            items={row.items} />
          {row.items.length === 0 && <p className="hint">Rien trouvé pour l’instant en {row.genre.label.toLowerCase()}.</p>}
          <BookCarousel title={`À relire en ${row.genre.label.toLowerCase()}`} hint="Tes coups de cœur de ce genre."
            items={row.reread} />
        </div>
      ))}
      <BookCarousel
        title="Vous voulez tous les deux le lire"
        items={shared.filter((x) => visible(x.book)).map((x) => ({
          book: x.book,
          caption: `avec ${x.friends.map(name).join(', ')}`,
          reason: 'Idéal en lecture commune',
        }))}
      />
      <BookCarousel
        title="Tes amis ont adoré"
        hint="Les avis des amis qui ont les mêmes goûts que toi comptent davantage."
        actions={actions}
        items={friendPicks.filter((p) => visible(p.book)).map((p) => {
          const closest = [...p.raters].sort((a, b) => (b.match ?? 0) - (a.match ?? 0))[0]
          return {
            book: p.book,
            caption: p.raters.map((r) => `${name(r.uid)} ${formatRating(r.rating)}★`).join(', '),
            reason: closest?.match && closest.match >= 0.75
              ? `${name(closest.uid)} a les mêmes goûts que toi à ${Math.round(closest.match * 100)} %`
              : undefined,
          }
        })}
      />
      {discover?.similar.map((row) => (
        <BookCarousel key={row.because} title={`Parce que tu as aimé ${row.because}`} actions={actions}
          hint="Des livres qui partagent ses thèmes."
          items={row.books.filter(visible).map((book) => ({ book }))} />
      ))}
      {discover?.byAuthor.map((row) => (
        <BookCarousel key={row.author} title={`Encore de ${row.author}`} actions={actions}
          hint={row.because ? `Parce que tu as aimé ${row.because}.` : undefined}
          items={row.books.filter(visible).map((book) => ({ book }))} />
      ))}
      {discover?.byGenre && (
        <BookCarousel
          title={`Populaires en ${discover.byGenre.genre.label.toLowerCase()}`}
          hint="Le genre qui revient le plus dans tes lectures."
          actions={actions}
          items={discover.byGenre.books.filter(visible).map((book) => ({ book }))}
        />
      )}
      {!discover && !mineLoading && <><CarouselSkeleton /><CarouselSkeleton /></>}
      {discover && shared.length === 0 && friendPicks.length === 0 && discover.byAuthor.length === 0 && discover.similar.length === 0 && !discover.byGenre && (
        <p className="hint">Note quelques livres pour recevoir des suggestions.</p>
      )}

      <SentRecommendations />
    </>
  )
}

type ItemProps = {
  rec: Recommendation
  fresh: boolean
  sender: { name: string; avatarId: string } | undefined
  myEntry: UserBook | null
  myUid: string
}

function InboxItem({ rec, fresh, sender, myEntry, myUid }: ItemProps) {
  const book = { workId: rec.workId, title: rec.title, authors: rec.authors, coverUrl: rec.coverUrl, year: null }
  if (rec.kind === 'loan') {
    const canLend = myEntry?.owned && !myEntry.lentTo
    return (
      <li className={fresh ? 'inbox-item loan fresh' : 'inbox-item loan'}>
        <BookCover url={rec.coverUrl} title={rec.title} />
        <div className="inbox-body">
          <p className="small">
            <strong>{sender?.name ?? '…'}</strong> aimerait t'emprunter{' '}
            <Link to={`/livre/${rec.workId}`} className="feed-book">{rec.title}</Link>
          </p>
          <p className="muted small">{timeAgo(rec.createdAt)}</p>
          <div className="row-buttons left">
            {canLend && myEntry && (
              <button className="btn btn-primary small-btn" onClick={async () => {
                await lendTo(myEntry, rec.fromUid)
                await deleteRecommendation(rec.id)
              }}>
                Je lui prête
              </button>
            )}
            {myEntry?.lentTo && <span className="muted small">Déjà prêté</span>}
            <button className="link-button" onClick={() => deleteRecommendation(rec.id)}>
              {canLend ? 'Pas maintenant' : 'Supprimer'}
            </button>
          </div>
        </div>
      </li>
    )
  }
  return (
    <li className={fresh ? 'inbox-item fresh' : 'inbox-item'}>
      <Link to={`/livre/${rec.workId}`} state={{ book }}>
        <BookCover url={rec.coverUrl} title={rec.title} />
      </Link>
      <div className="inbox-body">
        <Link to={`/livre/${rec.workId}`} state={{ book }} className="feed-book">{rec.title}</Link>
        <p className="muted small inbox-from">
          <Avatar avatarId={sender?.avatarId ?? 'fox'} size="small" />
          {sender?.name ?? '…'} · {timeAgo(rec.createdAt)}
          {fresh && <span className="new-badge">Nouveau</span>}
        </p>
        {rec.requestId && <p className="small request-tag">💭 En réponse à ton envie du moment</p>}
        {rec.message && <p className="rec-message">« {rec.message} »</p>}
        {/* Ta réaction (une seule) : la même liste que partout, ou un emoji / mot à toi */}
        <Reactions reactions={rec.reaction ? { [myUid]: rec.reaction } : {}} myUid={myUid}
          onReact={(emoji) => reactToRecommendation(rec, myUid, emoji)} />
        <div className="row-buttons left">
          {myEntry ? (
            <span className="pill">{STATUS_LABELS[myEntry.status]}</span>
          ) : (
            <button className="btn small-btn" onClick={() => setStatus(myUid, book, null, 'to_read')}>
              + À lire
            </button>
          )}
          <button className="link-button" onClick={() => deleteRecommendation(rec.id)}>Supprimer</button>
        </div>
      </div>
    </li>
  )
}

// Les recos que tu as envoyées : vues ou pas, et la réaction de ton amie
function SentRecommendations() {
  const me = useCurrentUser()
  const users = useUsers()
  const sent = useSent(me.uid)
  const [open, setOpen] = useState(false)
  if (sent.length === 0) return null
  const shown = open ? sent : sent.slice(0, 3)
  return (
    <section className="card sent-recs">
      <h2>Tes recos envoyées</h2>
      <ul>
        {shown.map((r) => (
          <li key={r.id}>
            <BookCover url={r.coverUrl} title={r.title} />
            <span className="small">
              <Link to={`/livre/${r.workId}`} className="feed-book">{r.title}</Link> → {users.get(r.toUid)?.name ?? '…'}
              <br />
              <span className="muted">
                {r.reaction ? <>a réagi <span className="sent-reaction">{r.reaction}</span></> : r.readAt ? 'vue' : 'pas encore vue'}
                {' · '}{timeAgo(r.createdAt)}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {sent.length > 3 && <button className="link-button" onClick={() => setOpen(!open)}>{open ? 'Réduire' : `Voir les ${sent.length}`}</button>}
    </section>
  )
}
