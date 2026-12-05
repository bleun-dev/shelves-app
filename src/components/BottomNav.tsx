import { NavLink } from 'react-router-dom'
import { useCurrentUser } from '../auth/AuthContext'
import { useInbox } from '../social/recommendations'
import { BooksIcon, ChatIcon, GiftIcon, SearchIcon, UserIcon } from '../ui/icons'
import { useStore } from '../ui/store'
import { tourTab } from './Tour'

const tabs = [
  { to: '/bibliotheque', label: 'Biblio', Icon: BooksIcon },
  { to: '/recherche', label: 'Chercher', Icon: SearchIcon },
  { to: '/activite', label: 'Activité', Icon: ChatIcon },
  { to: '/pour-toi', label: 'Pour toi', Icon: GiftIcon },
  { to: '/profil', label: 'Profil', Icon: UserIcon },
]

export default function BottomNav() {
  const user = useCurrentUser()
  const unread = useInbox(user.uid).items.filter((r) => !r.readAt).length
  // Pendant le mini-tuto, l'onglet dont on parle s'illumine
  const highlighted = useStore(tourTab)

  return (
    <nav className={highlighted !== null ? 'bottom-nav touring' : 'bottom-nav'}>
      {/* Le nom de l'app n'apparaît que dans le menu latéral (ordinateur) */}
      <span className="nav-brand"><img src="/icons/blossom-wordmark.png" alt="Blossom" /></span>
      {tabs.map((tab) => (
        // NavLink ajoute automatiquement la classe "active" sur l'onglet courant
        <NavLink key={tab.to} to={tab.to}
          className={({ isActive }) => ['nav-item', isActive && 'active', highlighted === tab.to && 'tour-highlight'].filter(Boolean).join(' ')}>
          <span className="nav-icon" aria-hidden>
            <tab.Icon size={24} />
            {tab.to === '/pour-toi' && unread > 0 && <span className="badge">{unread}</span>}
          </span>
          <span className="nav-label">{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
