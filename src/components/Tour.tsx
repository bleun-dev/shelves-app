import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { doc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { useCurrentUser } from '../auth/AuthContext'
import { useUsers } from '../users/useUsers'
import { createStore, useStore } from '../ui/store'
import { DecorationArt } from '../shelf/decorations'
import { ActivityDemo, BookDemo, ForYouDemo, LibraryDemo, ProfileDemo, SearchDemo } from './TourDemos'

// Le mini-tuto de la première connexion. Il se promène dans les vrais onglets de l'app :
// à chaque étape, il ouvre l'onglet, met en lumière l'endroit important (le reste de
// l'écran s'assombrit) et rejoue le geste principal dans une petite démo animée.
// Il s'affiche tant que le profil n'a pas `tutorialSeen` (une seule fois, sur tous
// les appareils) et peut être relancé depuis le profil avec openTour().

const reopened = createStore(false)
export const openTour = () => reopened.set(true)

// L'onglet du menu mis en valeur pendant l'étape (lu par BottomNav)
export const tourTab = createStore<string | null>(null)

type Step = {
  title: string
  text: string
  route: string | null      // l'onglet à ouvrir (null = on reste où on est)
  targets: string[]         // l'élément à mettre en lumière : le premier sélecteur trouvé
  demo: React.ReactNode
}

const STEPS: Step[] = [
  {
    title: 'Bienvenue dans Blossom',
    text: 'Un carnet de lecture partagé entre amies : garde une trace de tout ce que tu lis, découvre ce que lisent les autres et échangez vos coups de cœur. L’app est privée, seules les amies invitées y ont accès.',
    route: null, targets: [], demo: <MiniShelf />,
  },
  {
    title: 'Ta bibliothèque',
    text: 'Tous tes livres, rangés en quatre listes : À lire, En cours, Lu et Abandonné. Ajoute-leur des collections (#été, #coups-de-cœur…) pour t’y retrouver.',
    route: '/bibliotheque', targets: ['.tabs', '.empty'], demo: <LibraryDemo />,
  },
  {
    title: 'Chercher',
    text: 'Un livre par son titre, ou un auteur pour voir tous ses livres. Le bouton ⋯ d’un résultat le range sans ouvrir sa fiche. Tu peux aussi scanner un code-barres 📷.',
    route: '/recherche', targets: ['.search-bar'], demo: <SearchDemo />,
  },
  {
    title: 'La fiche d’un livre',
    text: 'Le résumé, ta note, ta critique… et les avis de tes amies. Garde tes citations, recommande-le à une amie ou lancez une lecture commune.',
    route: null, targets: [], demo: <BookDemo />,
  },
  {
    title: 'Activité',
    text: 'Le fil de tes amies : ce qu’elles commencent, finissent, notent et critiquent. Réagis, commente, et touche un avatar pour voir son étagère.',
    route: '/activite', targets: ['.friends-row', '.feed', '.hint'], demo: <ActivityDemo />,
  },
  {
    title: 'Pour toi',
    text: 'Les livres que tes amies te recommandent, des suggestions d’après tes lectures… et 💭 « Envie de… » pour leur demander une reco selon ton humeur.',
    route: '/pour-toi', targets: ['.inbox', '.carousel-section', '.hint'], demo: <ForYouDemo />,
  },
  {
    title: 'Ton profil',
    text: 'Fixe-toi un objectif de lecture 🎯, et regarde ta bibliothèque se remplir au fil de tes lectures. Personnalise-la avec « Décorer » : bois, papier peint, objets…',
    route: '/profil', targets: ['.shelf-head .shop-chip', '.furniture'], demo: <ProfileDemo />,
  },
]

type Rect = { top: number; left: number; width: number; height: number }

// Trouve l'élément à mettre en lumière (il peut apparaître un peu après le changement d'onglet)
// et suit sa position quand on fait défiler ou qu'on tourne le téléphone.
function useSpotlight(selectors: string[], active: boolean, pathname: string) {
  const [rect, setRect] = useState<Rect | null>(null)
  const key = selectors.join('|')
  useEffect(() => {
    if (!active || !key) {
      setRect(null)
      return
    }
    let el: Element | null = null
    let tries = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const measure = () => {
      if (!el) return
      const r = el.getBoundingClientRect()
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height })
    }
    const find = () => {
      el = key.split('|').map((s) => document.querySelector(s)).find(Boolean) ?? null
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' })
        timer = setTimeout(measure, 350)
      } else if (tries++ < 20) {
        timer = setTimeout(find, 100)
      } else {
        setRect(null)
      }
    }
    setRect(null)
    find()
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [key, active, pathname])
  return rect
}

export default function Tour() {
  const user = useCurrentUser()
  const profile = useUsers().get(user.uid)
  const again = useStore(reopened)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [index, setIndex] = useState(0)
  const touchX = useRef<number | null>(null)

  // Profil pas encore chargé : on attend, pour ne pas afficher le tuto à tort
  const open = again || (!!profile && !profile.tutorialSeen)
  const step = STEPS[index]
  const last = index === STEPS.length - 1
  const rect = useSpotlight(step.targets, open, pathname)

  // Ouvre l'onglet de l'étape, et allume son bouton dans le menu
  useEffect(() => {
    if (!open) return
    if (step.route && pathname !== step.route) navigate(step.route, { replace: true })
    tourTab.set(step.route)
  }, [open, step.route, pathname, navigate])

  function close(to?: string) {
    reopened.set(false)
    tourTab.set(null)
    setIndex(0)
    if (!profile?.tutorialSeen) {
      updateDoc(doc(db, 'users', user.uid), { tutorialSeen: true }).catch(console.error)
    }
    if (to) navigate(to)
  }

  // Flèches du clavier (ordinateur) et Échap pour passer
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(STEPS.length - 1, i + 1))
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1))
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!open) return null

  const PAD = 8
  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label="Présentation de l’app">
      {/* Le voile : il bloque les clics sur la page ; un trou laisse voir l'endroit important */}
      <div className={rect ? 'tour-veil clear' : 'tour-veil'} />
      {rect && (
        <div className="tour-hole" style={{
          top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2,
        }} />
      )}

      <div
        className={step.route || index === 3 ? 'tour-sheet card' : 'tour-sheet card centered'}
        // Glisser à gauche ou à droite sur téléphone
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return
          const dx = e.changedTouches[0].clientX - touchX.current
          if (dx < -50 && !last) setIndex(index + 1)
          if (dx > 50 && index > 0) setIndex(index - 1)
          touchX.current = null
        }}
      >
        <div className="tour-top">
          <span className="tour-count">{index + 1} / {STEPS.length}</span>
          <button className="link-button" onClick={() => close()}>Passer</button>
        </div>

        {/* key : la démo et le texte repartent de zéro à chaque étape */}
        <div key={index} className="tour-step">
          <div className="tour-demo">{step.demo}</div>
          <h2>{step.title}</h2>
          <p>{step.text}</p>
        </div>

        <div className="tour-dots" aria-hidden>
          {STEPS.map((_, i) => (
            <button key={i} className={i === index ? 'active' : ''} onClick={() => setIndex(i)} tabIndex={-1} />
          ))}
        </div>

        {last ? (
          <div className="tour-actions">
            <button className="btn" onClick={() => close('/profil?modifier=1')}>Mon profil</button>
            <button className="btn btn-primary" onClick={() => close('/recherche')}>Ajouter un livre</button>
          </div>
        ) : (
          <div className="tour-actions">
            <button className="btn" onClick={() => setIndex(index - 1)} disabled={index === 0}>Retour</button>
            <button className="btn btn-primary" onClick={() => setIndex(index + 1)}>
              {index === 0 ? 'C’est parti' : 'Suivant'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// Une petite étagère qui se remplit, pour l'accueil
function MiniShelf() {
  const books = [
    ['#8a6bb8', 56], ['#df8fa6', 48], ['#e3b04b', 60], ['#4f86b0', 52], ['#3f6b55', 44], ['#c8674b', 58],
  ] as const
  return (
    <svg width="190" height="96" viewBox="0 0 190 96" aria-hidden className="tour-shelf">
      <rect x="4" y="80" width="182" height="9" rx="2" fill="#a8784f" />
      <rect x="4" y="87" width="182" height="3" fill="#7d5536" />
      {books.map(([color, h], i) => (
        <rect key={i} className="tour-book" style={{ animationDelay: `${0.15 + i * 0.1}s` }}
          x={16 + i * 17} y={80 - h} width="15" height={h} rx="2" fill={color} />
      ))}
      <g transform="translate(130 36)"><DecorationArt id="candle" size={44} /></g>
    </svg>
  )
}
