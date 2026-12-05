import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useCurrentUser } from '../auth/AuthContext'
import BookCarousel from '../components/BookCarousel'
import ProfileCard from '../components/ProfileCard'
import ShelfView from '../components/ShelfView'
import ReadingGoal from '../components/ReadingGoal'
import ProfileWritings from '../components/ProfileWritings'
import Bookshelf from '../shelf/Bookshelf'
import { useUserEntries } from '../shelves/useUserEntries'
import { tasteMatches, useSharedToRead } from '../suggestions/useSuggestions'
import { useAllRatings } from '../suggestions/useGroupRankings'
import { CURRENT_YEAR } from '../utils/format'
import { useUsers } from '../users/useUsers'
import { BookListSkeleton, ProfileSkeleton } from '../components/Skeleton'

export default function FriendPage() {
  const { uid = '' } = useParams()
  const navigate = useNavigate()
  const me = useCurrentUser()
  const users = useUsers()
  const { entries, loading } = useUserEntries(uid)
  const profile = users.get(uid)
  // Les livres que vous avez tous les deux dans votre pile « À lire »
  const shared = useSharedToRead(me.uid, uid)
  const match = tasteMatches(me.uid, useAllRatings()).get(uid) ?? null
  const year = CURRENT_YEAR

  // Ton propre profil a sa page à toi
  if (uid === me.uid) return <Navigate to="/profil" replace />

  return (
    <>
      <button className="back" onClick={() => navigate(-1)}>← Retour</button>
      {!profile ? (
        users.size === 0 ? <ProfileSkeleton /> : <p className="hint">Profil introuvable.</p>
      ) : (
        <>
          <ProfileCard profile={profile} entries={entries} />
          <ReadingGoal profile={profile} entries={entries} />
          <div className="row-buttons left">
            {match !== null && (
              <span className="taste" title="Calculé sur les livres que vous avez notés tous les deux">
                Mêmes goûts que toi à {Math.round(match * 100)} %
              </span>
            )}
            <Link className="btn" to={`/bilan/${uid}/${year}`}>Son bilan {year}</Link>
          </div>

          <BookCarousel
            title={`Vous voulez tous les deux le lire (${shared.length})`}
            items={shared.map((x) => ({ book: x.book, caption: 'Lancer une lecture commune ?' }))}
          />

          <Bookshelf entries={entries} decorations={profile.decorations} settings={profile.shelf} title={`L'étagère de ${profile.name}`} />
          <ProfileWritings uid={profile.uid} entries={entries} />

          <h2 className="section-title big">Ses étagères</h2>
          {loading ? (
            <BookListSkeleton />
          ) : (
            <ShelfView entries={entries} emptyText="Rien sur cette étagère." />
          )}
        </>
      )}
    </>
  )
}
