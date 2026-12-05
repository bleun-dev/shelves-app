import type { ReadingSession } from '../../shelves/sessions'

const dateFormat = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
const toDate = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// L'historique de ta lecture d'un livre, jour par jour : « Jour 1 · mer. 26 nov. · +100 p. »
export default function ReadingJournal({ sessions }: { sessions: ReadingSession[] }) {
  const days = [...sessions].filter((s) => s.read > 0 || s.finished).sort((a, b) => a.day.localeCompare(b.day))
  if (days.length === 0) return null
  const first = toDate(days[0].day).getTime()
  const unitLabel = (s: ReadingSession) => (s.unit === 'percent' ? ' %' : ' p.')
  const pages = days.filter((s) => s.unit !== 'percent').reduce((sum, s) => sum + s.read, 0)

  return (
    <section className="journal">
      <h3 className="section-title">Mon journal de lecture</h3>
      <p className="muted small">
        {days.length} jour{days.length > 1 ? 's' : ''} de lecture
        {pages > 0 && ` · ${pages} pages · ${Math.round(pages / days.length)} par jour en moyenne`}
      </p>
      <ol className="journal-list">
        {days.map((s) => (
          <li key={`${s.workId}-${s.day}`}>
            <span className="journal-day">Jour {Math.round((toDate(s.day).getTime() - first) / 86_400_000) + 1}</span>
            <span className="muted small">{dateFormat.format(toDate(s.day))}</span>
            <span className="journal-read">{s.read > 0 ? `+${s.read}${unitLabel(s)}` : ''}</span>
            <span className="muted small">
              {s.read > 0 && (s.unit === 'percent' ? `${s.fromPage} → ${s.toPage} %` : `p. ${s.fromPage} → ${s.toPage}`)}
              {s.finished && ' 🎉 fini'}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
