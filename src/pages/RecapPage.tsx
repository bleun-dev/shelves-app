import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCurrentUser } from '../auth/AuthContext'
import BookCover from '../components/BookCover'
import StarRating from '../components/StarRating'
import Bookshelf from '../shelf/Bookshelf'
import { GENRE_COLORS } from '../shelf/spines'
import { GENRES } from '../books/genres'
import { subscribeToStatusEverywhere } from '../shelves/userBooks'
import { useUserEntries } from '../shelves/useUserEntries'
import { keyOf, type UserBook } from '../shelves/types'
import { subscribeToUserQuotes, type Quote } from '../social/quotes'
import { useUsers } from '../users/useUsers'
import { CURRENT_YEAR, monthName as nameOfMonth } from '../utils/format'
import { ProfileSkeleton } from '../components/Skeleton'

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']

// Le bilan de l'année, façon « rétrospective » : une suite de cartes qui apparaissent
// les unes après les autres. Tout est calculé à partir des étagères et des citations.
export default function RecapPage() {
  const { uid = '', year: yearParam = '' } = useParams()
  const year = Number(yearParam) || CURRENT_YEAR
  const navigate = useNavigate()
  const me = useCurrentUser()
  const users = useUsers()
  const profile = users.get(uid)
  const { entries, loading } = useUserEntries(uid)
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [everyoneRead, setEveryoneRead] = useState<UserBook[]>([])
  useEffect(() => subscribeToUserQuotes(uid, setQuotes), [uid])
  useEffect(() => subscribeToStatusEverywhere('read', setEveryoneRead), [])

  if (loading || !profile) return <ProfileSkeleton />

  const inYear = (e: UserBook) => e.status === 'read' && e.finishedAt?.toDate().getFullYear() === year
  const read = entries.filter(inYear).sort((a, b) => (a.finishedAt?.toMillis() ?? 0) - (b.finishedAt?.toMillis() ?? 0))
  const you = uid === me.uid
  const who = you ? 'tu as' : `${profile.name} a`

  const pages = read.reduce((sum, e) => sum + (e.progress?.unit === 'percent' ? 0 : e.progress?.total ?? 0), 0)
  const rated = read.filter((e) => e.rating)
  const average = rated.length ? rated.reduce((s, e) => s + (e.rating ?? 0), 0) / rated.length / 2 : null
  const best = [...rated].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))[0]
  const longest = [...read].filter((e) => e.progress?.total && e.progress.unit !== 'percent').sort((a, b) => (b.progress?.total ?? 0) - (a.progress?.total ?? 0))[0]
  const perMonth = MONTHS.map((_, m) => read.filter((e) => e.finishedAt?.toDate().getMonth() === m).length)
  const maxMonth = Math.max(1, ...perMonth)
  const bestMonth = perMonth.indexOf(Math.max(...perMonth))
  const genreCounts = new Map<string, number>()
  read.forEach((e) => e.genre && genreCounts.set(e.genre, (genreCounts.get(e.genre) ?? 0) + 1))
  const topGenre = [...genreCounts.entries()].sort((a, b) => b[1] - a[1])[0]
  const reviews = read.filter((e) => e.review).length
  const yearQuotes = quotes.filter((q) => q.createdAt.toDate().getFullYear() === year)

  // L'ami avec qui tu as le plus de lectures en commun cette année
  const keys = new Set(read.map(keyOf))
  const overlap = new Map<string, number>()
  everyoneRead.filter((e) => e.uid !== uid && inYear(e) && keys.has(keyOf(e)))
    .forEach((e) => overlap.set(e.uid, (overlap.get(e.uid) ?? 0) + 1))
  const buddy = [...overlap.entries()].sort((a, b) => b[1] - a[1])[0]

  const monthName = nameOfMonth(year, bestMonth)

  return (
    <>
      <button className="back" onClick={() => navigate(-1)}>← Retour</button>
      <header className="recap-hero">
        <p className="muted">Le bilan de {you ? 'ton' : profile.name} année</p>
        <h1 className="recap-big">{year}</h1>
        <div className="tags-filter">
          {[year - 1, year, year + 1].filter((y) => y <= CURRENT_YEAR).map((y) => (
            <Link key={y} to={`/bilan/${uid}/${y}`} replace className={y === year ? 'chip active' : 'chip'}>{y}</Link>
          ))}
        </div>
      </header>

      {read.length === 0 ? (
        <p className="hint">Aucun livre terminé en {year} pour l'instant.</p>
      ) : (
        <div className="recap">
          <RecapCard i={0}>
            <p>En {year}, {who} terminé</p>
            <p className="recap-big">{read.length} livre{read.length > 1 ? 's' : ''}</p>
            {pages > 0 && <p className="muted">soit environ {pages.toLocaleString('fr-FR')} pages</p>}
          </RecapCard>

          <RecapCard i={1}>
            <p>Mois par mois</p>
            <div className="recap-months">
              {perMonth.map((n, m) => (
                <span key={m} className="recap-month">
                  <span className="recap-bar" style={{ height: `${(n / maxMonth) * 100}%` }}>{n > 0 && <em>{n}</em>}</span>
                  <span className="muted small">{MONTHS[m]}</span>
                </span>
              ))}
            </div>
            <p className="muted small">Le mois le plus lu : {monthName}</p>
          </RecapCard>

          {topGenre && (
            <RecapCard i={2}>
              <p>Le genre de l'année</p>
              <p className="recap-big" style={{ color: GENRE_COLORS[topGenre[0]] }}>
                {GENRES.find((g) => g.id === topGenre[0])?.label}
              </p>
              <p className="muted">{topGenre[1]} livre{topGenre[1] > 1 ? 's' : ''}</p>
            </RecapCard>
          )}

          {best && (
            <RecapCard i={3}>
              <p>Le coup de cœur</p>
              <Link to={`/livre/${best.workId}`} className="recap-book">
                <BookCover url={best.coverUrl} title={best.title} size="medium" />
                <span>
                  <strong>{best.title}</strong>
                  <StarRating value={best.rating} size="small" />
                </span>
              </Link>
              {average !== null && <p className="muted small">Note moyenne : {average.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}★</p>}
            </RecapCard>
          )}

          {longest && (
            <RecapCard i={4}>
              <p>Le plus gros pavé</p>
              <p><strong>{longest.title}</strong>, {longest.progress?.total} pages</p>
            </RecapCard>
          )}

          <RecapCard i={5}>
            <p>Ce que {who} partagé</p>
            <p className="recap-big">{reviews} critique{reviews > 1 ? 's' : ''} · {yearQuotes.length} citation{yearQuotes.length > 1 ? 's' : ''}</p>
            {yearQuotes[0] && <p className="quote-text">« {yearQuotes[0].text} »</p>}
          </RecapCard>

          {buddy && (
            <RecapCard i={6}>
              <p>Ton binôme de lecture</p>
              <p className="recap-big">{users.get(buddy[0])?.name ?? '…'}</p>
              <p className="muted">{buddy[1]} livre{buddy[1] > 1 ? 's' : ''} lus tous les deux cette année</p>
            </RecapCard>
          )}

          <RecapCard i={7}>
            <p>Premier livre de l'année : <strong>{read[0].title}</strong></p>
            <p>Dernier en date : <strong>{read[read.length - 1].title}</strong></p>
          </RecapCard>

          <Bookshelf entries={read} decorations={profile.decorations} settings={profile.shelf} title={`L'étagère ${year}`} />
        </div>
      )}
    </>
  )
}

function RecapCard({ i, children }: { i: number; children: React.ReactNode }) {
  return (
    <section className="card recap-card" style={{ animationDelay: `${i * 0.12}s` }}>
      {children}
    </section>
  )
}
