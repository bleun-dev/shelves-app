import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCurrentUser } from '../../auth/AuthContext'
import type { BookSummary } from '../../books'
import { lendTo, setOwned } from '../../shelves/userBooks'
import type { UserBook } from '../../shelves/types'
import { recommend } from '../../social/recommendations'
import { useUsers } from '../../users/useUsers'
import { showToast } from '../../ui/toast'
import Avatar from '../Avatar'

// Qui a ce livre en papier, à qui il est prêté, et « Demander à l'emprunter »
export default function LoanSection({ book, mine, entries }: {
  book: BookSummary; mine: UserBook | null; entries: UserBook[]
}) {
  const me = useCurrentUser()
  const users = useUsers()
  const [asked, setAsked] = useState<string[]>([])
  const friends = [...users.values()].filter((u) => u.uid !== me.uid)
  const owners = entries.filter((e) => e.owned && e.uid !== me.uid)
  const name = (uid: string) => users.get(uid)?.name ?? '…'

  async function ask(ownerUid: string) {
    await recommend(me.uid, book, [ownerUid], 'Est-ce que tu pourrais me le prêter ?', 'loan')
    setAsked([...asked, ownerUid])
    showToast(`Demande envoyée à ${name(ownerUid)}`)
  }

  return (
    <section className="card">
      <h2>Prêts</h2>
      {mine && (
        <>
          <label className="checkbox">
            <input type="checkbox" checked={!!mine.owned} onChange={(e) => setOwned(mine, e.target.checked)} />
            J'ai ce livre (je peux le prêter)
          </label>
          {mine.owned && (
            <label className="field inline-field">
              <span>Prêté à</span>
              <select value={mine.lentTo ?? ''} onChange={(e) => lendTo(mine, e.target.value || null)}>
                <option value="">Personne, il est chez moi</option>
                {friends.map((f) => <option key={f.uid} value={f.uid}>{f.name}</option>)}
              </select>
            </label>
          )}
        </>
      )}
      {owners.length === 0 ? (
        <p className="muted small">Aucun ami n'a indiqué avoir ce livre.</p>
      ) : (
        <ul className="owners">
          {owners.map((e) => (
            <li key={e.uid}>
              <Link to={`/ami/${e.uid}`} className="person">
                <Avatar avatarId={users.get(e.uid)?.avatarId ?? 'fox'} size="small" />
                <strong>{name(e.uid)}</strong>
              </Link>{' '}
              l'a{e.lentTo ? <span className="muted"> (prêté à {e.lentTo === me.uid ? 'toi' : name(e.lentTo)})</span> : null}
              {!e.lentTo && (
                <button className="btn small-btn" disabled={asked.includes(e.uid)} onClick={() => ask(e.uid)}>
                  {asked.includes(e.uid) ? 'Demandé ✓' : "Demander à l'emprunter"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
