import { createContext, useContext, useEffect, useState } from 'react'
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db, googleProvider } from '../firebase'

// Les 4 états possibles de la connexion
type AuthStatus =
  | { state: 'loading' }                      // on ne sait pas encore
  | { state: 'signedOut' }                    // personne n'est connecté
  | { state: 'notAllowed'; email: string }    // connecté, mais pas dans la liste d'amis
  | { state: 'ready'; user: User }            // connecté et autorisé

type AuthContextValue = {
  status: AuthStatus
  login: () => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>({ state: 'loading' })

  useEffect(() => {
    // Firebase appelle cette fonction à chaque changement : connexion, déconnexion,
    // et aussi au chargement de la page (la session est mémorisée par le navigateur).
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setStatus({ state: 'signedOut' })
        return
      }
      const email = (user.email ?? '').toLowerCase()
      try {
        // 1. Est-ce que l'email est dans la liste autorisée ?
        const allowed = await getDoc(doc(db, 'allowedEmails', email))
        if (!allowed.exists()) {
          setStatus({ state: 'notAllowed', email })
          return
        }
        // 2. Premier passage : on crée son profil dans users/{uid}
        const userRef = doc(db, 'users', user.uid)
        const profile = await getDoc(userRef)
        if (!profile.exists()) {
          await setDoc(userRef, {
            name: (user.displayName ?? email.split('@')[0]).slice(0, 50),
            avatarId: 'fox',
            bio: '',
            favorites: [],
            createdAt: serverTimestamp(),
          })
        }
        setStatus({ state: 'ready', user })
      } catch (error) {
        // Une règle de sécurité qui refuse la lecture arrive ici aussi
        console.error(error)
        setStatus({ state: 'notAllowed', email })
      }
    })
    return unsubscribe // arrête l'écoute si le composant disparaît
  }, [])

  const value: AuthContextValue = {
    status,
    login: async () => {
      await signInWithPopup(auth, googleProvider)
    },
    logout: () => signOut(auth),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// Hook pour lire la connexion depuis n'importe quel composant : const { status } = useAuth()
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>')
  return ctx
}

// Raccourci pour les pages protégées : renvoie l'utilisateur connecté
export function useCurrentUser(): User {
  const { status } = useAuth()
  if (status.state !== 'ready') throw new Error('Aucun utilisateur connecté')
  return status.user
}
