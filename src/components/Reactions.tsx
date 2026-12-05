import { useState } from 'react'
import { REACTIONS } from '../social/reactions'

type Props = {
  reactions: Record<string, string> | undefined
  myUid: string
  onReact: (emoji: string | null) => void
  names?: (uid: string) => string   // pour l'infobulle « Léa, Tom »
  readOnly?: boolean                // sous ta propre critique : on voit les réactions, sans en ajouter
}

export const MAX_REACTION = 24

// Les réactions déjà posées (avec leur nombre) + un bouton pour en ajouter une :
// un emoji de la liste, ou n'importe quel emoji ou petit mot (« Trop hâte ! »)
export default function Reactions({ reactions = {}, myUid, onReact, names, readOnly = false }: Props) {
  const [picking, setPicking] = useState(false)
  const [writing, setWriting] = useState(false)
  const [custom, setCustom] = useState('')
  const mine = reactions[myUid] ?? null

  // Toutes les réactions présentes, celles de la liste d'abord puis les personnalisées
  const values = [...new Set(Object.values(reactions))]
    .sort((a, b) => (REACTIONS.indexOf(a as never) + 1 || 99) - (REACTIONS.indexOf(b as never) + 1 || 99))
  const counts = values.map((value) => ({
    value,
    uids: Object.entries(reactions).filter(([, e]) => e === value).map(([uid]) => uid),
  }))

  function choose(value: string) {
    const clean = value.trim().slice(0, MAX_REACTION)
    if (!clean) return
    onReact(clean === mine ? null : clean)
    setPicking(false)
    setWriting(false)
    setCustom('')
  }

  if (readOnly) {
    if (counts.length === 0) return null
    return (
      <div className="reactions read-only">
        {counts.map((r) => (
          <span key={r.value} className={[r.value === mine ? 'reaction mine' : 'reaction', [...r.value].length > 2 ? 'text' : ''].join(' ')}
            title={names ? r.uids.map(names).join(', ') : undefined}>
            <span className="reaction-emoji">{r.value}</span>{r.uids.length > 1 ? ` ${r.uids.length}` : ''}
          </span>
        ))}
      </div>
    )
  }

  return (
    <div className="reactions">
      {counts.map((r) => (
        <button
          key={r.value}
          className={[r.value === mine ? 'reaction mine' : 'reaction', [...r.value].length > 2 ? 'text' : ''].join(' ')}
          onClick={() => choose(r.value)}
          title={names ? r.uids.map(names).join(', ') : undefined}
        >
          <span className="reaction-emoji">{r.value}</span>{r.uids.length > 1 ? ` ${r.uids.length}` : ''}
        </button>
      ))}
      {writing ? (
        <span className="reaction-custom">
          <input autoFocus value={custom} maxLength={MAX_REACTION} placeholder="Un emoji ou un mot"
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') choose(custom); if (e.key === 'Escape') setWriting(false) }} />
          <button className="reaction-choice" onClick={() => choose(custom)} disabled={!custom.trim()} aria-label="Envoyer">↵</button>
        </span>
      ) : picking ? (
        <span className="reaction-picker">
          {REACTIONS.map((emoji) => (
            <button key={emoji} className="reaction-choice" onClick={() => choose(emoji)} aria-label={`Réagir ${emoji}`}>
              {emoji}
            </button>
          ))}
          <button className="reaction-choice more" onClick={() => setWriting(true)} aria-label="Autre réaction">✏️</button>
        </span>
      ) : (
        <button className="reaction add" onClick={() => setPicking(true)} aria-label="Ajouter une réaction">
          😊 {counts.length === 0 ? 'Réagir' : '+'}
        </button>
      )}
    </div>
  )
}
