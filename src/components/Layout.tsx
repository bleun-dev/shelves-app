import { useEffect, useRef } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { useCurrentUser } from '../auth/AuthContext'
import { backfillBookKeys } from '../shelves/userBooks'
import { useUserEntries } from '../shelves/useUserEntries'
import { Toaster } from '../ui/toast'
import { celebrate, CelebrationLayer } from '../ui/celebrate'
import { useUsers } from '../users/useUsers'
import type { UserBook } from '../shelves/types'
import { CURRENT_YEAR } from '../utils/format'
import { readInYear } from './ReadingGoal'
import BottomNav from './BottomNav'
import Tour from './Tour'

// Position de défilement de chaque page visitée (clé = l'entrée dans l'historique)
const scrollPositions = new Map<string, number>()

// Bouton retour : on revient à l'endroit exact où l'on était dans la page précédente.
// Nouvelle page : on part du haut. Simple changement de filtre sur la même page (genre, tri,
// onglet… gardés dans l'URL) : on reste où l'on est. Le contenu arrive parfois après coup (résultats de
// recherche), donc on réessaie quelques fois le temps que la page soit assez longue.
function useScrollMemory() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const previousPath = useRef(location.pathname)

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  }, [])

  useEffect(() => {
    const key = location.key
    const saved = scrollPositions.get(key)
    let tries = 0
    let timer: ReturnType<typeof setTimeout> | undefined

    if (navigationType === 'POP' && saved !== undefined) {
      const restore = () => {
        window.scrollTo(0, saved)
        if (Math.abs(window.scrollY - saved) > 2 && tries++ < 25) timer = setTimeout(restore, 60)
      }
      restore()
    } else if (navigationType === 'REPLACE' && previousPath.current === location.pathname) {
      scrollPositions.set(key, window.scrollY)
    } else {
      window.scrollTo(0, 0)
    }
    previousPath.current = location.pathname

    const onScroll = () => scrollPositions.set(key, window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      clearTimeout(timer)
      window.removeEventListener('scroll', onScroll)
    }
  }, [location.key, location.pathname, navigationType])
}

// Quand le livre qui fait atteindre l'objectif de l'année est marqué « Lu » : fête !
// (on compare au compte précédent pour ne pas fêter à chaque ouverture de l'app)
function useGoalCelebration(entries: UserBook[]) {
  const user = useCurrentUser()
  const goal = useUsers().get(user.uid)?.goals[CURRENT_YEAR] ?? null
  const previous = useRef<number | null>(null)
  const read = readInYear(entries, CURRENT_YEAR)
  useEffect(() => {
    if (entries.length === 0) return
    if (goal && previous.current !== null && previous.current < goal && read >= goal) {
      celebrate({ title: `Objectif ${CURRENT_YEAR} atteint !`, subtitle: `${read} livres lus`, art: <span className="goal-trophy">🏆</span>, falling: 'petal' })
    }
    previous.current = read
  }, [read, goal, entries.length])
}

export default function Layout() {
  const user = useCurrentUser()
  const { entries } = useUserEntries(user.uid)
  useScrollMemory()

  useGoalCelebration(entries)

  // Maintenance silencieuse : complète la clé titre + auteur de tes anciennes entrées
  useEffect(() => {
    backfillBookKeys(entries).catch((error) => console.warn('Mise à jour des clés :', error))
  }, [entries])

  return (
    <div className="app">
      <main className="content">
        {/* <Outlet /> affiche la page qui correspond à l'URL actuelle */}
        <Outlet />
      </main>
      <BottomNav />
      <Toaster />
      <CelebrationLayer />
      <Tour />
    </div>
  )
}
