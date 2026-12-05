import { useState } from 'react'
import { setGoal, type UserProfile } from '../users/useUsers'
import type { UserBook } from '../shelves/types'
import { CURRENT_YEAR } from '../utils/format'

const PRESETS = [12, 24, 52]

// Les livres finis pendant une année
export function readInYear(entries: UserBook[], year: number) {
  return entries.filter((e) => e.status === 'read' && e.finishedAt?.toDate().getFullYear() === year).length
}

// Où on en est par rapport au rythme prévu : livres d'avance (positif) ou de retard (négatif)
function pace(read: number, goal: number, now: number) {
  const start = new Date(CURRENT_YEAR, 0, 1).getTime()
  const end = new Date(CURRENT_YEAR + 1, 0, 1).getTime()
  const expected = Math.floor((goal * (now - start)) / (end - start))
  return read - expected
}

// L'objectif de lecture de l'année : un anneau qui se remplit.
// Sur ton profil (editable), tu le choisis ou le modifies ; chez une amie, on le voit seulement.
export default function ReadingGoal({ profile, entries, editable }: {
  profile: UserProfile
  entries: UserBook[]
  editable?: boolean
}) {
  const goal = profile.goals[CURRENT_YEAR] ?? null
  const read = readInYear(entries, CURRENT_YEAR)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(goal ?? 12)
  const [now] = useState(() => Date.now())

  if (!goal && !editable) return null

  async function save(count: number | null) {
    await setGoal(profile.uid, CURRENT_YEAR, count)
    setEditing(false)
  }

  if (editing || !goal) {
    return (
      <section className="card goal-card">
        <h2 className="section-title">🎯 Objectif {CURRENT_YEAR}</h2>
        {!goal && !editing ? (
          <>
            <p className="muted small">Combien de livres veux-tu lire cette année&nbsp;? Tes amies verront ta progression.</p>
            <button className="btn btn-primary" onClick={() => setEditing(true)}>Me fixer un objectif</button>
          </>
        ) : (
          <>
            <div className="goal-stepper">
              <button className="btn" onClick={() => setDraft(Math.max(1, draft - 1))} aria-label="Un de moins">−</button>
              <span><strong>{draft}</strong> livres</span>
              <button className="btn" onClick={() => setDraft(Math.min(365, draft + 1))} aria-label="Un de plus">+</button>
            </div>
            <div className="tags-filter wrap goal-presets">
              {PRESETS.map((p) => (
                <button key={p} className={draft === p ? 'chip active' : 'chip'} onClick={() => setDraft(p)}>
                  {p === 12 ? '1 par mois' : p === 24 ? '2 par mois' : '1 par semaine'}
                </button>
              ))}
            </div>
            <div className="row-buttons">
              {goal && <button className="link-button" onClick={() => save(null)}>Retirer l’objectif</button>}
              <button className="btn" onClick={() => setEditing(false)}>Annuler</button>
              <button className="btn btn-primary" onClick={() => save(draft)}>Valider</button>
            </div>
          </>
        )}
      </section>
    )
  }

  const ratio = Math.min(1, read / goal)
  const done = read >= goal
  const diff = pace(read, goal, now)
  const status = done
    ? `Objectif atteint 🎉${read > goal ? ` (+${read - goal})` : ''}`
    : diff > 0 ? `${diff} livre${diff > 1 ? 's' : ''} d’avance`
    : diff === 0 ? 'Pile dans le rythme'
    : `${-diff} livre${diff < -1 ? 's' : ''} de retard, rien de grave 🌱`
  const R = 34
  const C = 2 * Math.PI * R

  return (
    <section className={done ? 'card goal-card done' : 'card goal-card'}>
      <svg className="goal-ring" width="84" height="84" viewBox="0 0 84 84" aria-hidden>
        <circle cx="42" cy="42" r={R} className="goal-ring-track" />
        <circle cx="42" cy="42" r={R} className="goal-ring-fill"
          strokeDasharray={C} strokeDashoffset={C * (1 - ratio)} transform="rotate(-90 42 42)" />
        <text x="42" y="47" textAnchor="middle">{Math.round(ratio * 100)}%</text>
      </svg>
      <div className="goal-text">
        <span className="muted small">Objectif {CURRENT_YEAR}</span>
        <strong>{read} / {goal} livres</strong>
        <span className="small">{status}</span>
        {editable && <button className="link-button" onClick={() => { setDraft(goal); setEditing(true) }}>Modifier</button>}
      </div>
    </section>
  )
}
