import { useState } from 'react'
import { setProgress } from '../../shelves/userBooks'
import { isPercent, percentOf, type UserBook } from '../../shelves/types'
import ProgressBar from '../ProgressBar'

type Unit = 'pages' | 'percent'

// Où tu en es : en pages (« 120 / 400 ») ou en pourcentage (liseuse, livre audio…),
// avec des boutons rapides. Chaque mise à jour alimente le journal de lecture et la flamme.
export default function ProgressEditor({ entry, pageCount }: { entry: UserBook; pageCount: number | null }) {
  const current = entry.progress ?? { page: 0, total: pageCount }
  const [unit, setUnit] = useState<Unit>(isPercent(current) ? 'percent' : 'pages')
  const [value, setValue] = useState(String(current.page))
  const [total, setTotal] = useState(!isPercent(current) && current.total ? String(current.total) : pageCount ? String(pageCount) : '')

  const totalNumber = Number(total) > 0 ? Number(total) : null

  function save(next: number, as: Unit = unit) {
    const clean = Math.max(0, Math.round(next))
    const capped = as === 'percent' ? Math.min(100, clean) : totalNumber ? Math.min(clean, totalNumber) : clean
    setValue(String(capped))
    setProgress(entry, capped, totalNumber, as)
  }

  // Passer de pages à % (ou l'inverse) : on convertit si on connaît le nombre de pages
  function switchUnit(next: Unit) {
    if (next === unit) return
    const n = Number(value) || 0
    const converted = !totalNumber ? 0
      : next === 'percent' ? Math.round((n / totalNumber) * 100) : Math.round((n / 100) * totalNumber)
    setUnit(next)
    save(converted, next)
  }

  const steps = unit === 'percent' ? [5, 10, 25] : [10, 25, 50]
  return (
    <div className="progress-editor">
      <ProgressBar percent={percentOf(entry.progress)} />
      <div className="progress-row">
        <div className="segmented unit-switch">
          <button className={unit === 'pages' ? 'active' : ''} onClick={() => switchUnit('pages')}>Pages</button>
          <button className={unit === 'percent' ? 'active' : ''} onClick={() => switchUnit('percent')}>%</button>
        </div>
        {unit === 'pages' ? (
          <div className="progress-inputs">
            <label>
              Page
              <input inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)}
                onBlur={() => save(Number(value) || 0)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
            </label>
            <span>/</span>
            <label>
              <input inputMode="numeric" value={total} placeholder="?" onChange={(e) => setTotal(e.target.value)}
                onBlur={() => save(Number(value) || 0)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
              pages
            </label>
          </div>
        ) : (
          <div className="progress-inputs">
            <label>
              <input inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)}
                onBlur={() => save(Number(value) || 0)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
              %
            </label>
          </div>
        )}
      </div>
      <div className="row-buttons left">
        {steps.map((n) => (
          <button key={n} className="btn small-btn" onClick={() => save((Number(value) || 0) + n)}>
            +{n}{unit === 'percent' ? ' %' : ''}
          </button>
        ))}
      </div>
    </div>
  )
}
