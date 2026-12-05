import { useState } from 'react'
import { GENRES, genreById, type Genre } from '../books/genres'
import { createRequest, type ReadingRequest } from '../social/requests'
import { MAX_MOOD_GENRES, setMoodGenres } from '../users/useUsers'
import { showToast } from '../ui/toast'

// Les envies du moment qui ont un équivalent dans les demandes « Envie de… »
const REQUEST_MOODS: Record<string, string> = { romance: 'romance', romantasy: 'romantasy', darkromance: 'darkromance', cosy: 'cosy', fantasy: 'escape', thriller: 'thrill', horreur: 'thrill' }

const label = (g: Genre) => `${g.emoji} ${g.label}`

// « En ce moment, j'ai envie de… » en haut de Pour toi : choisir 1 à 3 genres.
// Une fois choisis, la ligne se replie ; « Modifier » la rouvre.
export default function MoodPicker({ uid, chosen, suggested, myRequest }: {
  uid: string
  chosen: string[]
  suggested: Genre | null          // genre de tes 3 dernières lectures, s'il n'est pas déjà choisi
  myRequest: ReadingRequest | null // ta demande « Envie de… » en cours
}) {
  const [editing, setEditing] = useState(chosen.length === 0)
  const [asking, setAsking] = useState(false)
  const genres = chosen.map(genreById).filter((g): g is Genre => !!g)

  const toggle = (id: string) => {
    const next = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]
    if (next.length > MAX_MOOD_GENRES) return
    setMoodGenres(uid, next)
  }

  async function ask() {
    setAsking(true)
    try {
      const moods = [...new Set(chosen.map((id) => REQUEST_MOODS[id]).filter(Boolean))]
      await createRequest(uid, moods, `Envie de ${genres.map((g) => g.label.toLowerCase()).join(', ')}`)
      showToast('Demande envoyée à tes amies 💌')
    } finally {
      setAsking(false)
    }
  }

  const suggestion = suggested && (
    <p className="mood-suggest small">
      <span>Tu lis beaucoup de <strong>{suggested.label.toLowerCase()}</strong> ces temps-ci</span>
      {chosen.length < MAX_MOOD_GENRES && (
        <button className="chip" onClick={() => setMoodGenres(uid, [...chosen, suggested.id])}>+ {label(suggested)}</button>
      )}
    </p>
  )

  if (genres.length > 0 && !editing) {
    return (
      <section className="card mood-card">
        <p className="mood-head">
          <span>En ce moment, j’ai envie de</span>
          <button className="link-button" onClick={() => setEditing(true)}>Modifier</button>
        </p>
        <div className="mood-chosen">
          {genres.map((g) => (
            <button key={g.id} className="chip active" onClick={() => toggle(g.id)} aria-label={`Retirer ${g.label}`}>
              {label(g)} <span aria-hidden>✕</span>
            </button>
          ))}
        </div>
        {suggestion}
        {myRequest ? (
          <p className="muted small">💭 Ta demande à tes amies est en cours, plus bas.</p>
        ) : (
          <button className="link-button" disabled={asking} onClick={ask}>💭 Demander des idées à mes amies</button>
        )}
      </section>
    )
  }

  return (
    <section className="card mood-card">
      <p className="mood-head">
        <span>En ce moment, j’ai envie de…</span>
        {genres.length > 0 && <button className="link-button" onClick={() => setEditing(false)}>OK</button>}
      </p>
      <div className="mood-picker">
        {GENRES.map((g) => {
          const on = chosen.includes(g.id)
          return (
            <button key={g.id} className={on ? 'chip active' : 'chip'} onClick={() => toggle(g.id)}
              disabled={!on && chosen.length >= MAX_MOOD_GENRES}>
              {label(g)}
            </button>
          )
        })}
      </div>
      {suggestion}
      <p className="muted small">Jusqu’à {MAX_MOOD_GENRES} genres. Tes suggestions s’adaptent jusqu’à ce que tu changes d’envie.</p>
    </section>
  )
}
