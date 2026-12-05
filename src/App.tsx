import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import LibraryPage from './pages/LibraryPage'
import SearchPage from './pages/SearchPage'
import ActivityPage from './pages/ActivityPage'
import ForYouPage from './pages/ForYouPage'
import ProfilePage from './pages/ProfilePage'
import BookPage from './pages/BookPage'
import FriendPage from './pages/FriendPage'
import AuthorPage from './pages/AuthorPage'
import BuddyReadPage from './pages/BuddyReadPage'
import RecapPage from './pages/RecapPage'
import { BookListSkeleton } from './components/Skeleton'

// Le scanner embarque une grosse bibliothèque : lazy() ne la télécharge
// que quand quelqu'un ouvre vraiment la page scanner.
const ScanPage = lazy(() => import('./pages/ScanPage'))
const ImportPage = lazy(() => import('./pages/ImportPage'))

export default function App() {
  return (
    <Routes>
      {/* Toutes les pages partagent le Layout (contenu + menu du bas) */}
      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to="/bibliotheque" replace />} />
        <Route path="/bibliotheque" element={<LibraryPage />} />
        <Route path="/recherche" element={<SearchPage />} />
        <Route path="/activite" element={<ActivityPage />} />
        <Route path="/pour-toi" element={<ForYouPage />} />
        <Route path="/profil" element={<ProfilePage />} />
        {/* Pages de détail : pas dans le menu, on y arrive par un lien */}
        <Route path="/livre/:workId" element={<BookPage />} />
        <Route path="/ami/:uid" element={<FriendPage />} />
        <Route path="/auteur/:name" element={<AuthorPage />} />
        <Route path="/lecture-commune/:id" element={<BuddyReadPage />} />
        <Route path="/bilan/:uid/:year" element={<RecapPage />} />
        <Route path="/importer" element={<Suspense fallback={null}><ImportPage /></Suspense>} />
        <Route
          path="/scanner"
          element={
            <Suspense fallback={<BookListSkeleton count={2} />}>
              <ScanPage />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/bibliotheque" replace />} />
      </Route>
    </Routes>
  )
}
