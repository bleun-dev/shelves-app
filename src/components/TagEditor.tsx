import { useState } from 'react'
import { setTags } from '../shelves/userBooks'
import { MAX_TAG_LENGTH, MAX_TAGS, type UserBook } from '../shelves/types'
import { useUserEntries } from '../shelves/useUserEntries'

// Tes tags (collections) pour ce livre, avec tes autres tags proposés en un clic
export default function TagEditor({ entry }: { entry: UserBook }) {
  const { entries } = useUserEntries(entry.uid)
  const [text, setText] = useState('')
  const [adding, setAdding] = useState(false)

  const suggestions = [...new Set(entries.flatMap((e) => e.tags))]
    .filter((t) => !entry.tags.some((mine) => mine.toLowerCase() === t.toLowerCase()))
    .sort((a, b) => a.localeCompare(b, 'fr'))

  function add(raw: string) {
    const tag = raw.trim().replace(/^#/, '').slice(0, MAX_TAG_LENGTH)
    if (!tag || entry.tags.length >= MAX_TAGS) return
    if (entry.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) return
    setTags(entry, [...entry.tags, tag])
    setText('')
  }

  return (
    <div className="tag-editor">
      <div className="tags-filter">
        {entry.tags.map((t) => (
          <button key={t} className="chip active" onClick={() => setTags(entry, entry.tags.filter((x) => x !== t))}
            aria-label={`Retirer le tag ${t}`}>
            #{t} ✕
          </button>
        ))}
        {!adding && entry.tags.length < MAX_TAGS && (
          <button className="chip add-tag" onClick={() => setAdding(true)}>+ tag</button>
        )}
      </div>
      {adding && suggestions.length > 0 && (
        <div className="tags-filter tag-suggestions">
          {suggestions.map((t) => (
            <button key={t} className="chip" onClick={() => add(t)}>+ #{t}</button>
          ))}
        </div>
      )}
      {adding && entry.tags.length < MAX_TAGS && (
        <div className="comment-form">
          <input
            autoFocus
            value={text}
            maxLength={MAX_TAG_LENGTH}
            placeholder="Nouveau tag (ex. Été 2027)"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') add(text); if (e.key === 'Escape') setAdding(false) }}
          />
          {text.trim()
            ? <button className="btn" onClick={() => add(text)}>Ajouter</button>
            : <button className="btn" onClick={() => setAdding(false)}>OK</button>}
        </div>
      )}
    </div>
  )
}
