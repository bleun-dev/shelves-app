import { createStore, useStore } from './store'

type Celebration = {
  id: number
  title: string
  subtitle?: string
  art: React.ReactNode      // l'illustration au centre (une plante, une icône…)
  falling?: 'leaf' | 'heart' | 'petal'
}

const store = createStore<Celebration | null>(null)
let nextId = 1

// Une petite scène animée au centre de l'écran (livre fini, lecture commune lancée…).
// Disparaît seule après 2,6 s, ou au toucher.
export function celebrate(c: Omit<Celebration, 'id'>) {
  const id = nextId++
  store.set({ ...c, id })
  setTimeout(() => {
    if (store.get()?.id === id) store.set(null)
  }, 2600)
}

const FALLING = {
  leaf: <svg width="18" height="18" viewBox="0 0 24 24"><path d="M5 19C5 10 10 5 19 5c0 9-5 14-14 14z" fill="#8cb66f" /></svg>,
  heart: <svg width="18" height="18" viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="#e48a8a" /></svg>,
  petal: <svg width="16" height="16" viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="5" ry="9" fill="#f2b8c6" /></svg>,
}

export function CelebrationLayer() {
  const c = useStore(store)
  if (!c) return null
  return (
    <div className="celebration" key={c.id} onClick={() => store.set(null)} role="status">
      {/* 14 feuilles (ou cœurs, pétales) qui tombent en tournoyant, chacune avec son décalage */}
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} className="falling"
          style={{ left: `${(i * 29) % 100}%`, animationDelay: `${(i % 7) * 0.15}s`, animationDuration: `${2 + (i % 3) * 0.4}s` }}>
          {FALLING[c.falling ?? 'leaf']}
        </span>
      ))}
      <div className="celebration-card">
        <div className="celebration-art">{c.art}</div>
        <p className="celebration-title">{c.title}</p>
        {c.subtitle && <p className="celebration-subtitle">{c.subtitle}</p>}
      </div>
    </div>
  )
}
