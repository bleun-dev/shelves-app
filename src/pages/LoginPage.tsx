import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'

export default function LoginPage() {
  const { status, login, logout } = useAuth()
  const [error, setError] = useState<string | null>(null)

  async function handleLogin() {
    setError(null)
    try {
      await login()
    } catch {
      setError('La connexion a échoué. Réessaie.')
    }
  }

  return (
    <div className="center-screen login">
      <h1 className="login-logo"><img src="/icons/blossom-wordmark.png" alt="Blossom" width="280" /></h1>
      <p className="login-tagline">Nos lectures, entre amis.</p>

      {status.state === 'notAllowed' ? (
        <>
          <p className="login-warning">
            Le compte <strong>{status.email}</strong> n'est pas sur la liste.
            Demande à l'admin de t'ajouter.
          </p>
          <button className="btn" onClick={logout}>Changer de compte</button>
        </>
      ) : (
        <button className="btn btn-primary" onClick={handleLogin}>
          Se connecter avec Google
        </button>
      )}

      {error && <p className="login-warning">{error}</p>}
    </div>
  )
}
