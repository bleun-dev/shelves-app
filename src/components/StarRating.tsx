type Props = {
  value: number | null                       // de 1 à 10, null = pas de note
  onChange?: (value: number | null) => void  // absent = lecture seule
  size?: 'small' | 'large'
}

// 5 étoiles, chacune coupée en deux moitiés cliquables → 10 valeurs possibles.
// Cliquer sur la note actuelle l'efface.
export default function StarRating({ value, onChange, size = 'large' }: Props) {
  const current = value ?? 0

  return (
    <div className={`stars stars-${size}`} role={onChange ? 'radiogroup' : 'img'}
      aria-label={value ? `${value / 2} étoiles sur 5` : 'Pas de note'}>
      {[1, 2, 3, 4, 5].map((star) => {
        // Remplissage de cette étoile : 0 %, 50 % ou 100 %
        const fill = Math.min(Math.max(current - (star - 1) * 2, 0), 2) * 50
        return (
          <span key={star} className="star">
            <span className="star-empty">★</span>
            <span className="star-full" style={{ width: `${fill}%` }}>★</span>
            {onChange &&
              [star * 2 - 1, star * 2].map((half) => (
                <button
                  key={half}
                  type="button"
                  className={half % 2 === 1 ? 'star-half left' : 'star-half right'}
                  aria-label={`${half / 2} étoiles`}
                  onClick={() => onChange(half === value ? null : half)}
                />
              ))}
          </span>
        )
      })}
    </div>
  )
}
