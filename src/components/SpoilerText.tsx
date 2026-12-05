import { useState } from 'react'

// Un texte flouté tant qu'on n'a pas touché « Afficher le spoiler »
export default function SpoilerText({ text, spoiler, className = '' }: {
  text: string; spoiler?: boolean; className?: string
}) {
  const [revealed, setRevealed] = useState(false)
  if (!spoiler || revealed) return <p className={className}>{text}</p>
  return (
    <button className={`spoiler ${className}`} onClick={() => setRevealed(true)}>
      <span className="spoiler-label">⚠ Spoiler : toucher pour afficher</span>
      <span className="spoiler-text" aria-hidden>{text}</span>
    </button>
  )
}
