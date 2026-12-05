import { useAuth } from './AuthContext'
import LoginPage from '../pages/LoginPage'
import { FullScreenLoader } from '../components/Skeleton'

// Affiche l'app seulement si quelqu'un d'autorisé est connecté, sinon la page de connexion
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const { status } = useAuth()

  if (status.state === 'loading') {
    return <FullScreenLoader />
  }
  if (status.state !== 'ready') {
    return <LoginPage />
  }
  return <>{children}</>
}
