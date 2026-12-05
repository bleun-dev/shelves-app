import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useCurrentUser } from '../auth/AuthContext'
import Avatar from '../components/Avatar'
import BookCover from '../components/BookCover'
import RecommendPanel from '../components/RecommendPanel'
import ReviewComments from '../components/ReviewComments'
import StarRating from '../components/StarRating'
import TagEditor from '../components/TagEditor'
import MergePanel from '../components/MergePanel'
import Reactions from '../components/Reactions'
import SpoilerText from '../components/SpoilerText'
import StatusTags, { CoverTag } from '../components/book/StatusTags'
import ProgressEditor from '../components/book/ProgressEditor'
import ReadingJournal from '../components/book/ReadingJournal'
import RelatedBooks from '../components/book/RelatedBooks'
import { genresOf, GENRES } from '../books/genres'
import { specificSubjects } from '../books/ranking'
import { useReadingSessions } from '../shelves/sessions'
import QuotesSection from '../components/book/QuotesSection'
import LoanSection from '../components/book/LoanSection'
import BuddySection from '../components/book/BuddySection'
import { react } from '../social/reactions'
import { showToast } from '../ui/toast'
import { EARN } from '../shelf/points'
import type { BookDetails, BookSummary } from '../books'
import { fetchOriginalEdition, getBookDetails, type OriginalEdition } from '../books/bookCache'
import { linkGoogleToOpenLibrary, resolveAlias } from '../books/aliases'
import { bookKeyOf } from '../books/combine'
import { isGoogleId } from '../books/googleBooks'
import { removeFromShelves, setRating, setReview, userBookId } from '../shelves/userBooks'
import { useBookGroup } from '../shelves/useBookGroup'
import { formatRating, STATUS_LABELS, type UserBook, progressText } from '../shelves/types'
import { useUsers } from '../users/useUsers'
import { formatDate } from '../utils/format'
import { BookPageSkeleton } from '../components/Skeleton'

type Loaded = { workId: string; data: BookDetails; rootId: string }

export default function BookPage() {
  const { workId = '' } = useParams()
  const navigate = useNavigate()
  const user = useCurrentUser()
  const users = useUsers()
  // Le résumé transmis par la page précédente (absent si on arrive par un lien direct)
  const seen = (useLocation().state as { book?: BookSummary } | null)?.book
  // Édition affichée : ?edition=fr ou ?edition=original. Sans précision, celle de ta langue
  // de lecture (l'originale si tu lis en anglais). Elle est dans l'URL : un rechargement
  // ou un lien partagé garde la bonne édition.
  const [params, setParams] = useSearchParams()
  const language = users.get(user.uid)?.language ?? 'fr'
  const asked = params.get('edition')
  const edition = asked === 'original' || asked === 'fr' ? asked : language === 'en' ? 'original' : 'fr'

  const [original, setOriginal] = useState<{ workId: string; data: OriginalEdition | null } | null>(null)

  // Charge la fiche (cache Firestore, sinon Open Library / Google Books) et trouve la fiche
  // de référence de son groupe d'éditions. Un livre Google que Open Library connaît par
  // son ISBN est relié automatiquement, SANS redirection : la fiche française reste française.
  // TanStack Query garde la fiche en mémoire : revenir sur ce livre est instantané.
  const queryClient = useQueryClient()
  const bookQuery = useQuery({
    queryKey: ['book', workId],
    queryFn: async (): Promise<Loaded> => {
      const [data, rootId] = await Promise.all([getBookDetails(workId, seen), resolveAlias(workId)])
      const linked = rootId === workId ? await linkGoogleToOpenLibrary(data, user.uid).catch(() => null) : null
      return { workId, data, rootId: linked ?? rootId }
    },
  })
  const loadError = bookQuery.isError
  // Statistiques du groupe pour ce livre (calculées chaque nuit, toutes éditions confondues)
  const statsQuery = useQuery({
    queryKey: ['bookStats', workId],
    queryFn: async () => {
      const snap = await getDoc(doc(db, 'bookStats', workId))
      return snap.exists() ? (snap.data() as BookStats) : null
    },
  })
  // Après un « relier à une autre fiche », on met à jour la fiche en cache directement
  const setBook = (next: Loaded) => queryClient.setQueryData(['book', workId], next)
  const book = bookQuery.data ?? null

  const loaded = book?.workId === workId ? book : null
  const details = loaded?.data ?? null

  // Une édition originale existe-t-elle ? (pas pour un livre Google : c'est déjà une édition précise)
  const hasOriginal =
    !!details && !isGoogleId(workId) &&
    !!(details.originalTitle || details.descriptionSource === 'google' || details.isbn)
  // Fiche ancienne qui n'a pas gardé l'original : on le récupère quand on le demande
  const needsOriginal =
    edition === 'original' && hasOriginal && !!details &&
    (!details.originalTitle || (details.descriptionSource === 'google' && !details.originalDescription))
  useEffect(() => {
    if (!needsOriginal || !details) return
    let cancelled = false
    fetchOriginalEdition(details)
      .then((data) => !cancelled && setOriginal({ workId, data }))
      .catch(() => !cancelled && setOriginal({ workId, data: null }))
    return () => {
      cancelled = true
    }
  }, [needsOriginal, details, workId])
  const fetched = original?.workId === workId ? original.data : null

  // Ce qui est affiché selon l'édition choisie
  const view = !details
    ? null
    : edition === 'original' && hasOriginal
      ? {
          title: details.originalTitle ?? fetched?.title ?? details.title,
          coverUrl: details.originalCoverUrl ?? fetched?.coverUrl ?? details.coverUrl,
          description:
            details.descriptionSource === 'google'
              ? details.originalDescription ?? fetched?.description ?? null
              : details.description,
          note: null,
        }
      : {
          title: details.title,
          coverUrl: details.coverUrl,
          description: details.description,
          note: details.description && details.descriptionSource !== 'google'
            ? "Pas de résumé français trouvé : voici celui d'Open Library."
            : null,
        }

  // Les avis de tout le monde, toutes éditions reliées, en temps réel
  const { entries, aliases, workIds } = useBookGroup(
    workId,
    loaded?.rootId ?? null,
    details ? bookKeyOf(details.title, details.authors) : null,
  )

  const mine = entries.find((e) => e.uid === user.uid) ?? null
  const mySessions = useReadingSessions(user.uid)
  const friends = entries.filter((e) => e.uid !== user.uid)

  if (loadError) {
    return (
      <>
        <button className="back" onClick={() => navigate(-1)}>← Retour</button>
        <p className="hint">Impossible de charger ce livre.</p>
      </>
    )
  }
  // loaded vide : chargement en cours, ou on vient de passer à un autre livre
  if (!loaded || !details || !view) return <BookPageSkeleton />
  // Le livre tel qu'il est affiché : c'est ce titre-là qui ira sur tes étagères
  const shownBook: BookSummary = { ...details, title: view.title, coverUrl: view.coverUrl }
  const switchEdition = (next: 'fr' | 'original') =>
    setParams({ edition: next }, { replace: true })

  const finished = mine?.status === 'read' || mine?.status === 'abandoned'
  const name = (uid: string) => users.get(uid)?.name ?? '…'

  // Un coup de cœur (4,5★ et plus) reçoit un lettrage doré sur l'étagère
  async function rate(entry: UserBook, rating: number | null) {
    await setRating(entry, rating)
    if ((rating ?? 0) >= 9 && (entry.rating ?? 0) < 9) showToast('Coup de cœur : lettrage doré sur ton étagère ✨')
  }

  return (
    <>
      <button className="back" onClick={() => navigate(-1)}>← Retour</button>

      {/* Sur ordinateur : la couverture et « Ma lecture » à gauche, le reste à droite */}
      <div className="book-layout">
      <div className="book-aside">
      <section className="book-hero">
        <div className="cover-wrap">
          <BookCover url={view.coverUrl} title={view.title} size="large" />
          {mine && <CoverTag status={mine.status} />}
        </div>
        <div>
          <h1 className="book-title">{view.title}</h1>
          {hasOriginal && (
            <div className="segmented small-segmented edition-switch">
              <button className={edition === 'fr' ? 'active' : ''} onClick={() => switchEdition('fr')}>
                Français
              </button>
              <button className={edition === 'original' ? 'active' : ''} onClick={() => switchEdition('original')}>
                Original
              </button>
            </div>
          )}
          <p className="book-authors">
            {details.authors.length === 0
              ? 'Auteur inconnu'
              : details.authors.map((author, i) => (
                  <span key={author}>
                    {i > 0 && ', '}
                    {/* encodeURIComponent : un nom peut contenir des espaces, accents, apostrophes */}
                    <Link to={`/auteur/${encodeURIComponent(author)}`} className="author-link">{author}</Link>
                  </span>
                ))}
          </p>
          {details.year && <p className="muted">{details.year}</p>}
          <BookGenres subjects={details.subjects} saved={mine?.genre ?? null} />
          {statsQuery.data && <GroupStatsLine stats={statsQuery.data} />}
        </div>
      </section>

      {/* ---- Ma lecture ---- */}
      <section className="card my-reading">
        <div className="card-head">
          <h2>Ma lecture</h2>
          {mine && <EntryMenu onRemove={() => removeFromShelves(user.uid, mine.workId)} />}
        </div>
        <StatusTags book={shownBook} mine={mine} />

        {mine && (
          <p className="dates">
            {mine.startedAt && <>Commencé le {formatDate(mine.startedAt)}. </>}
            {mine.finishedAt && <>Terminé le {formatDate(mine.finishedAt)}.</>}
          </p>
        )}

        {mine?.status === 'reading' && <ProgressEditor key={mine.progress?.unit ?? 'pages'} entry={mine} pageCount={details.pageCount ?? null} />}
        {mine && <ReadingJournal sessions={mySessions.filter((x) => workIds.includes(x.workId) || x.workId === mine.workId)} />}

        {/* La note et la critique n'apparaissent qu'une fois le livre lu ou abandonné */}
        {mine && finished && (
          <>
            <StarRating value={mine.rating} onChange={(r) => rate(mine, r)} />
            <MyReview entry={mine} names={name} onSave={async (t, spoiler) => {
              const first = !mine.review && t.trim() !== ''
              await setReview(mine, t, spoiler)
              if (first) showToast(`Critique publiée · +${EARN.review} marque-pages`)
            }} />
          </>
        )}

        {mine && (
          <>
            <h3 className="section-title">Mes tags</h3>
            <TagEditor entry={mine} />
          </>
        )}
      </section>

      </div>

      <div className="book-main">
      {/* ---- L'avis de mes amies : critiques et notes d'abord, puis qui l'a sur ses étagères ---- */}
      <FriendsOpinions friends={friends} myUid={user.uid} names={name} />

      <RecommendPanel book={shownBook} entries={entries} />

      <BuddySection book={shownBook} workIds={workIds} />
      <QuotesSection book={shownBook} workIds={workIds} progress={mine?.progress ?? null} pageCount={details.pageCount ?? null} />
      <LoanSection book={shownBook} mine={mine} entries={entries} />

      {/* ---- Résumé (en premier dans la colonne de droite sur ordinateur) ---- */}
      <div className="summary-slot">
      {edition === 'original' && needsOriginal && !fetched ? (
        <p className="hint">Chargement de l'édition originale…</p>
      ) : (
        view.description && <Description key={edition} text={view.description} note={view.note} />
      )}

      </div>

      <RelatedBooks book={details} subjects={details.subjects ?? []} />

      <MergePanel
        book={details}
        rootId={loaded.rootId}
        aliases={aliases}
        onLinked={(rootId) => setBook({ ...loaded, rootId })}
      />
      </div>
      </div>
    </>
  )
}

// Ta critique : affichée comme publiée, avec « Modifier » ; sinon un bouton pour l'écrire.
// Les réactions de tes amies s'affichent sans bouton (on ne réagit pas à sa propre critique).
function MyReview({ entry, names, onSave }: {
  entry: UserBook
  names: (uid: string) => string
  onSave: (text: string, spoiler: boolean) => Promise<void>
}) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(entry.review ?? '')
  const [spoiler, setSpoiler] = useState(!!entry.reviewSpoiler)
  const [saving, setSaving] = useState(false)

  function open() {
    setText(entry.review ?? '')
    setSpoiler(!!entry.reviewSpoiler)
    setEditing(true)
  }
  async function save() {
    setSaving(true)
    try {
      await onSave(text, spoiler)
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  if (editing) {
    const changed = text.trim() !== (entry.review ?? '').trim() || spoiler !== !!entry.reviewSpoiler
    return (
      <div className="review-form">
        <textarea autoFocus value={text} maxLength={5000} rows={4}
          placeholder="Qu’as-tu pensé de ce livre ?" onChange={(e) => setText(e.target.value)} />
        <label className="checkbox">
          <input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} />
          Ma critique contient des spoilers
        </label>
        <div className="row-buttons">
          <button className="btn" onClick={() => setEditing(false)}>Annuler</button>
          <button className="btn btn-primary" disabled={!changed || saving} onClick={save}>
            {saving ? 'Enregistrement…' : entry.review ? 'Enregistrer' : 'Publier'}
          </button>
        </div>
        {entry.review && (
          <button className="link-button danger-link" onClick={async () => {
            if (!confirm('Supprimer ta critique ?')) return
            await onSave('', false)
            setEditing(false)
          }}>Supprimer ma critique</button>
        )}
      </div>
    )
  }

  if (!entry.review) {
    return <button className="btn full write-review" onClick={open}>✍️ Écrire ma critique</button>
  }

  return (
    <div className="my-review">
      <div className="my-review-head">
        <span className="muted small">
          Ma critique{entry.reviewedAt ? ` · publiée le ${formatDate(entry.reviewedAt)}` : ''}
          {entry.reviewSpoiler && <span className="spoiler-badge">⚠ spoilers</span>}
        </span>
        <button className="link-button" onClick={open}>✏️ Modifier</button>
      </div>
      <p className="review my-review-text">{entry.review}</p>
      <Reactions reactions={entry.reactions} myUid={entry.uid} names={names} onReact={() => {}} readOnly />
      <ReviewComments entry={entry} />
    </div>
  )
}

// Le petit menu ⋯ de « Ma lecture » (actions rares, à l'abri des clics par erreur)
function EntryMenu({ onRemove }: { onRemove: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="entry-menu">
      <button className="more-button static" aria-label="Plus d’options" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? '✕' : '⋯'}
      </button>
      {open && (
        <div className="entry-menu-list" role="menu">
          <button role="menuitem" className="danger-link" onClick={() => {
            setOpen(false)
            if (confirm('Retirer ce livre de tes étagères ? Ta note et ta critique seront supprimées.')) onRemove()
          }}>
            Retirer de mes étagères
          </button>
        </div>
      )}
    </div>
  )
}

// L'avis de mes amies : d'abord celles qui ont noté ou critiqué le livre,
// puis une ligne pour celles qui l'ont simplement sur leurs étagères
function FriendsOpinions({ friends, myUid, names }: {
  friends: UserBook[]; myUid: string; names: (uid: string) => string
}) {
  const users = useUsers()
  const withOpinion = friends
    .filter((e) => e.review || e.rating)
    .sort((a, b) => (b.review ? 1 : 0) - (a.review ? 1 : 0))
  const others = friends.filter((e) => !e.review && !e.rating)

  return (
    <section className="card friends-opinions">
      <h2>L’avis de mes amies</h2>
      {friends.length === 0 && <p className="muted">Aucune amie n’a encore ce livre sur ses étagères.</p>}
      {friends.length > 0 && withOpinion.length === 0 && <p className="muted small">Pas encore de note ni de critique.</p>}
      {withOpinion.length > 0 && (
        <ul className="friend-entries">
          {withOpinion.map((entry) => {
            const friend = users.get(entry.uid)
            return (
              <li key={entry.uid}>
                <div className="friend-entry-head">
                  <Link to={`/ami/${entry.uid}`} className="person">
                    <Avatar avatarId={friend?.avatarId ?? 'fox'} size="small" />
                    <strong>{friend?.name ?? '…'}</strong>
                  </Link>
                  {entry.rating && (
                    <span className="friend-rating">
                      <StarRating value={entry.rating} size="small" />
                      {formatRating(entry.rating)}
                    </span>
                  )}
                  {entry.status !== 'read' && <span className={`pill tag-${entry.status} pill-tag`}>{STATUS_LABELS[entry.status]}</span>}
                </div>
                {entry.review && (
                  <>
                    <SpoilerText text={entry.review} spoiler={entry.reviewSpoiler} className="review" />
                    <Reactions reactions={entry.reactions} myUid={myUid} names={names}
                      onReact={(e) => react('userBooks', userBookId(entry.uid, entry.workId), myUid, e)} />
                    <ReviewComments entry={entry} />
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {others.length > 0 && (
        <p className="friends-shelves small">
          <span className="muted">{withOpinion.length > 0 ? 'Aussi sur leurs étagères : ' : 'Sur leurs étagères : '}</span>
          {others.map((entry, i) => {
            const friend = users.get(entry.uid)
            const detail = entry.status === 'reading' && entry.progress?.page
              ? `en cours, ${progressText(entry.progress)}`
              : STATUS_LABELS[entry.status].toLowerCase()
            return (
              <span key={entry.uid}>
                {i > 0 && ' · '}
                <Link to={`/ami/${entry.uid}`} className="person-inline">
                  <Avatar avatarId={friend?.avatarId ?? 'fox'} size="small" /> {friend?.name ?? '…'}
                </Link>{' '}
                <span className="muted">({detail})</span>
              </span>
            )
          })}
        </p>
      )}
    </section>
  )
}

// Résumé replié par défaut s'il est long
// Résumé, replié par défaut s'il est long
function Description({ text, note }: { text: string; note: string | null }) {
  const [open, setOpen] = useState(false)
  const long = text.length > 300
  return (
    <section className="card">
      <h2>Résumé</h2>
      {note && <p className="muted small">{note}</p>}
      <p className="description">{long && !open ? `${text.slice(0, 300)}…` : text}</p>
      {long && (
        <button className="link-button" onClick={() => setOpen(!open)}>
          {open ? 'Réduire' : 'Lire la suite'}
        </button>
      )}
    </section>
  )
}

type BookStats = { ratingAvg: number | null; ratingCount: number; readers: number; reading: number; toRead: number }

// « Chez vous : 4 lecteurs · 2 en cours · 4,3★ »
function GroupStatsLine({ stats }: { stats: BookStats }) {
  const parts = [
    stats.readers && `${stats.readers} lu${stats.readers > 1 ? 's' : ''}`,
    stats.reading && `${stats.reading} en cours`,
    stats.toRead && `${stats.toRead} à lire`,
    stats.ratingAvg !== null && `${formatRating(Math.round(stats.ratingAvg))}★ (${stats.ratingCount} avis)`,
  ].filter(Boolean)
  if (parts.length === 0) return null
  return <p className="group-stats">Chez vous : {parts.join(' · ')}</p>
}

// Les genres du livre : ceux de l'app (cliquables, mènent aux livres du genre),
// sinon quelques thèmes plus précis venus d'Open Library
function BookGenres({ subjects, saved }: { subjects: string[]; saved: string | null }) {
  const genres = genresOf(subjects)
  const savedGenre = GENRES.find((g) => g.id === saved)
  const list = savedGenre && !genres.includes(savedGenre) ? [savedGenre, ...genres] : genres
  const themes = list.length < 2 ? specificSubjects(subjects, 3 - list.length) : []
  if (list.length === 0 && themes.length === 0) return null
  return (
    <div className="genre-chips">
      {list.slice(0, 3).map((g) => <Link key={g.id} to={`/recherche?genre=${g.id}`} className="genre-chip">{g.label}</Link>)}
      {themes.map((t) => <span key={t} className="genre-chip theme">{t}</span>)}
    </div>
  )
}
