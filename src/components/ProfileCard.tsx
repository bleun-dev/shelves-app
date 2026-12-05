import { Link } from 'react-router-dom'
import Avatar from './Avatar'
import Flame from './Flame'
import { GENRES } from '../books/genres'
import BookCover from './BookCover'
import type { UserProfile } from '../users/useUsers'
import type { UserBook } from '../shelves/types'

type Props = { profile: UserProfile; entries: UserBook[] }

// L'année en cours, calculée une fois au chargement de l'app
const YEAR = new Date().getFullYear()

// En-tête d'un profil : avatar, nom, flamme, bio, genres préférés, statistiques et 5 livres préférés
export default function ProfileCard({ profile, entries }: Props) {
  const year = YEAR
  const read = entries.filter((e) => e.status === 'read')
  const readThisYear = read.filter((e) => e.finishedAt?.toDate().getFullYear() === year).length

  return (
    <section className="profile-card">
      <div className="profile-head">
        <Avatar avatarId={profile.avatarId} size="large" />
        <div>
          <h1 className="profile-name">{profile.name}</h1>
          <p className="muted small">
            {readThisYear} lu{readThisYear > 1 ? 's' : ''} en {year} · {read.length} au total
          </p>
          <Flame uid={profile.uid} />
        </div>
      </div>
      {profile.bio && <p className="bio">{profile.bio}</p>}
      {profile.favoriteGenres.length > 0 && (
        <div className="genre-chips">
          {profile.favoriteGenres.map((id) => {
            const g = GENRES.find((x) => x.id === id)
            return g ? <Link key={id} to={`/recherche?genre=${id}`} className="genre-chip">{g.label}</Link> : null
          })}
        </div>
      )}

      {profile.favorites.length > 0 && (
        <>
          <h2 className="section-title">Livres préférés</h2>
          <div className="favorites">
            {profile.favorites.map((f) => (
              <Link key={f.workId} to={`/livre/${f.workId}`} className="favorite">
                <BookCover url={f.coverUrl} title={f.title} size="medium" />
                <span>{f.title}</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
