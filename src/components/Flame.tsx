import { useCurrentUser } from '../auth/AuthContext'
import { streakOf, useReadingSessions } from '../shelves/sessions'

// La flamme : jours de lecture d'affilée (une page notée ou un livre fini suffit).
// Pour toi, un petit rappel si tu n'as pas encore lu aujourd'hui.
export default function Flame({ uid, compact }: { uid: string; compact?: boolean }) {
  const me = useCurrentUser()
  const sessions = useReadingSessions(uid)
  const { length, readToday } = streakOf(sessions)
  const own = uid === me.uid

  if (length === 0) {
    return own && !compact ? <span className="flame-pill off">🔥 Note ta page du jour pour allumer ta flamme</span> : null
  }
  return (
    <span className={readToday ? 'flame-pill' : 'flame-pill waiting'} title="Jours de lecture d’affilée">
      🔥 {length} jour{length > 1 ? 's' : ''}
      {own && !readToday && !compact && <span className="flame-hint"> · lis aujourd’hui pour la garder</span>}
    </span>
  )
}
