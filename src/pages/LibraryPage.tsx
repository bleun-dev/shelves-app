import { Link } from 'react-router-dom'
import { useCurrentUser } from '../auth/AuthContext'
import PageHeader from '../components/PageHeader'
import Flame from '../components/Flame'
import ShelfView from '../components/ShelfView'
import { useUserEntries } from '../shelves/useUserEntries'
import { BookListSkeleton } from '../components/Skeleton'

export default function LibraryPage() {
  const user = useCurrentUser()
  const { entries, loading } = useUserEntries(user.uid)

  return (
    <>
      <PageHeader title="Ma bibliothèque" />
      <div className="library-flame"><Flame uid={user.uid} /></div>
      {loading ? (
        <BookListSkeleton />
      ) : entries.length === 0 ? (
        <div className="empty">
          <p>Ta bibliothèque est vide pour l'instant.</p>
          <Link className="btn btn-primary" to="/recherche">Chercher un premier livre</Link>
          <Link className="link-button" to="/importer">Tu viens de Goodreads ou Babelio&nbsp;? Importe tes livres</Link>
        </div>
      ) : (
        <ShelfView entries={entries} emptyText="Aucun livre sur cette étagère." />
      )}
    </>
  )
}
