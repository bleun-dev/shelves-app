import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { setLanguage, type ReadingLanguage, type UserProfile } from '../users/useUsers'
import { openTour } from './Tour'
import { useTheme, type ThemeChoice } from '../ui/theme'
import { useMissingCount } from '../import/missing'

const LANGUAGES: { id: ReadingLanguage; label: string }[] = [
  { id: 'fr', label: 'Français' },
  { id: 'en', label: 'Anglais' },
  { id: 'both', label: 'Les deux' },
]

const THEMES: { id: ThemeChoice; label: string }[] = [
  { id: 'light', label: '🌸 Clair' },
  { id: 'dark', label: '🌙 Sombre' },
  { id: 'auto', label: 'Auto' },
]

// Les paramètres du profil, rangés derrière la roue ⚙️ : un panneau qui monte du bas
export default function SettingsSheet({ profile, onEdit, onClose }: {
  profile: UserProfile
  onEdit: () => void
  onClose: () => void
}) {
  const { logout } = useAuth()
  const [theme, setTheme] = useTheme()
  const missing = useMissingCount(profile.uid)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet card" role="dialog" aria-modal="true" aria-label="Paramètres" onClick={(e) => e.stopPropagation()}>
        <span className="sheet-handle" aria-hidden />
        <h2>Paramètres</h2>

        <ul className="settings-list">
          <li>
            <button onClick={() => { onClose(); onEdit() }}>
              <span className="settings-emoji">✏️</span>
              <span><strong>Modifier mon profil</strong><br /><span className="muted small">Prénom, avatar, bio, livres préférés</span></span>
            </button>
          </li>
          <li className="settings-language">
            <span className="settings-emoji">🌍</span>
            <div>
              <strong>Je lis en…</strong>
              <div className="segmented">
                {LANGUAGES.map((l) => (
                  <button key={l.id} className={profile.language === l.id ? 'active' : ''} onClick={() => setLanguage(profile.uid, l.id)}>
                    {l.label}
                  </button>
                ))}
              </div>
              <span className="muted small">Pour les tendances et les classements. La recherche et les lectures de tes amies restent toujours visibles.</span>
            </div>
          </li>
          <li className="settings-language">
            <span className="settings-emoji">🎨</span>
            <div>
              <strong>Apparence</strong>
              <div className="segmented">
                {THEMES.map((t) => (
                  <button key={t.id} className={theme === t.id ? 'active' : ''} onClick={() => setTheme(t.id)}>
                    {t.label}
                  </button>
                ))}
              </div>
              <span className="muted small">Auto suit le réglage de ton téléphone. Le choix est gardé sur cet appareil.</span>
            </div>
          </li>
          <li>
            <Link to="/importer" onClick={onClose}>
              <span className="settings-emoji">📥</span>
              <span><strong>Importer mes livres</strong><br /><span className="muted small">Depuis Goodreads ou Babelio{missing > 0 ? ` · ${missing} livre${missing > 1 ? 's' : ''} à retrouver` : ''}</span></span>
            </Link>
          </li>
          <li>
            <button onClick={() => { onClose(); openTour() }}>
              <span className="settings-emoji">💡</span>
              <span><strong>Revoir la présentation de l’app</strong></span>
            </button>
          </li>
          <li>
            <button className="danger" onClick={logout}>
              <span className="settings-emoji">🚪</span>
              <span><strong>Se déconnecter</strong></span>
            </button>
          </li>
        </ul>
      </section>
    </div>
  )
}
