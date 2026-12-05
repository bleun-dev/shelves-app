import { useEffect, useRef, useState } from 'react'
import { updateDecorations, updateShelfAndDecorations, type OwnedDecoration, type UserProfile } from '../users/useUsers'
import type { UserBook } from '../shelves/types'
import { subscribeToUserQuotes, type Quote } from '../social/quotes'
import { BookmarkIcon } from '../ui/icons'
import { showToast } from '../ui/toast'
import BookCover from '../components/BookCover'
import Bookshelf, { extraFor } from './Bookshelf'
import {
  DECORATIONS, DecorationArt, decorationOf, FAMILIES, FRAME_EMOJIS, inSeason, seasonLabel,
  type Decoration, type Family,
} from './decorations'
import { useBookmarkBalance } from './points'
import { spotOf, tidyDecorations, TOP } from './arrange'
import {
  MAX_PLAQUE, ORDERS, PALETTES, PLAQUE_STYLES, STYLE_PREFIX, WALLS, WOODS,
  type ShelfSettings, type Wall, type Wood,
} from './styles'

// L'atelier « Décorer » : l'étagère en grand, et le tiroir d'objets en bas.
// On fait glisser un objet du tiroir jusqu'à l'étagère (les livres s'écartent pour lui
// faire de la place), on le déplace de la même façon, on le ramène au tiroir pour le ranger.
// Toucher un objet ouvre ses réglages (couleur, contenu du cadre, livre en vitrine…).
// Tout reste un brouillon jusqu'à « Terminé » ; « Annuler » revient à l'étagère d'avant.
// (Seuls les achats sont enregistrés tout de suite : les marque-pages sont dépensés.)

type Draft = { shelf: ShelfSettings; decorations: OwnedDecoration[] }
type Tab = 'objects' | 'wood' | 'wall' | 'palette' | 'order' | 'plaque'
const TABS: { id: Tab; label: string }[] = [
  { id: 'objects', label: 'Objets' },
  { id: 'wood', label: 'Bois' },
  { id: 'wall', label: 'Fond' },
  { id: 'palette', label: 'Tranches' },
  { id: 'order', label: 'Rangement' },
  { id: 'plaque', label: 'Plaque' },
]
const TRAY = 'tray'
type Press = { id: string; x: number; y: number; source: 'shelf' | 'tray' | 'editor'; started: boolean }

export default function DecorateStudio({ profile, entries, onClose }: {
  profile: UserProfile
  entries: UserBook[]
  onClose: () => void
}) {
  const initial = useRef<Draft>({ shelf: profile.shelf, decorations: profile.decorations })
  const [draft, setDraft] = useState<Draft>(initial.current)
  const [dragging, setDragging] = useState<string | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('objects')
  const [family, setFamily] = useState<Family>('plants')
  const [saving, setSaving] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const press = useRef<Press | null>(null)

  const read = entries.filter((e) => e.status === 'read')
  const readCount = read.length
  const balance = useBookmarkBalance(profile.uid, entries, profile.decorations)
  const mine = (id: string) => draft.decorations.find((d) => d.id === id)
  const ownsStyle = (id: string) => profile.decorations.some((d) => d.id === STYLE_PREFIX + id)

  // Pendant l'atelier, la page derrière ne défile pas
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [])

  // ---- Modifier le brouillon ----
  const setShelf = (changes: Partial<ShelfSettings>) => setDraft((d) => ({ ...d, shelf: { ...d.shelf, ...changes } }))
  const updateDeco = (id: string, changes: Partial<OwnedDecoration>) =>
    setDraft((d) => ({ ...d, decorations: d.decorations.map((x) => (x.id === id ? { ...x, ...changes } : x)) }))
  function place(id: string, spot: string) {
    setDraft((d) => ({
      shelf: { ...d.shelf, spots: { ...d.shelf.spots, [id]: spot } },
      decorations: d.decorations.map((x) => (x.id === id ? { ...x, placed: true } : x)),
    }))
  }
  function putAway(id: string) {
    setDraft((d) => {
      const spots = { ...d.shelf.spots }
      delete spots[id]
      return { shelf: { ...d.shelf, spots }, decorations: d.decorations.map((x) => (x.id === id ? { ...x, placed: false } : x)) }
    })
  }
  function setOrder(order: ShelfSettings['order']) {
    const next = { ...draft.shelf, order }
    const tidy = tidyDecorations(read, next, draft.decorations)
    if (tidy) showToast('Les objets dont l’étage a disparu sont retournés au tiroir')
    setDraft(tidy ?? { ...draft, shelf: next })
  }

  // ---- Acheter (enregistré tout de suite, et ajouté au brouillon) ----
  async function buy(ownedId: string, name: string, price: number, unlockAt: number, extra: Partial<OwnedDecoration> = {}) {
    if (readCount < unlockAt) {
      showToast(`« ${name} » se débloque à ${unlockAt} livres lus`)
      return false
    }
    if (balance < price) {
      showToast(`Il te manque ${price - balance} marque-pages pour « ${name} »`)
      return false
    }
    const item: OwnedDecoration = { id: ownedId, placed: false, ...extra }
    await updateDecorations(profile.uid, [...profile.decorations, item])
    setDraft((d) => ({ ...d, decorations: [...d.decorations, item] }))
    showToast(`« ${name} » est à toi · −${price} marque-pages`)
    return true
  }

  async function chooseStyle(style: Wood | Wall, key: 'wood' | 'wall') {
    if (style.price && !ownsStyle(style.id)) {
      if (!(await buy(STYLE_PREFIX + style.id, style.label, style.price, style.unlockAt ?? 0))) return
    }
    setShelf({ [key]: style.id })
  }

  // Toucher un objet du tiroir : l'acheter s'il le faut, puis ouvrir ses réglages
  async function touchTile(deco: Decoration) {
    if (!mine(deco.id)) {
      if (!inSeason(deco)) {
        showToast(`« ${deco.name} » revient ${seasonLabel(deco)}`)
        return
      }
      if (!(await buy(deco.id, deco.name, deco.price, deco.unlockAt, { variant: deco.variants[0].id }))) return
    }
    setSelected(deco.id)
  }

  // ---- Glisser-déposer (souris et doigt) ----
  // Où l'objet atterrirait sous le doigt : le tiroir, le dessus du meuble, ou une place sur un étage
  function targetAt(x: number, y: number): string | null {
    const under = document.elementFromPoint(x, y)
    if (under?.closest('.studio-tray')) return TRAY
    const rows = [...(scroller.current?.querySelectorAll<HTMLElement>('[data-floor-key]') ?? [])]
    const row = rows.find((r) => {
      const b = r.getBoundingClientRect()
      return y >= b.top - 14 && y <= b.bottom + 14 && x >= b.left - 40 && x <= b.right + 40
    })
    if (!row) return null
    const key = row.dataset.floorKey as string
    if (key === TOP) return TOP
    const books = [...row.querySelectorAll<HTMLElement>('[data-book-index]')]
      .map((b) => ({ i: Number(b.dataset.bookIndex), r: b.getBoundingClientRect() }))
    if (books.length === 0) return spotOf(key, 0)
    // La ligne de livres la plus proche (un étage peut passer à la ligne)
    const nearest = books.reduce((a, b) =>
      Math.abs(b.r.top + b.r.height / 2 - y) < Math.abs(a.r.top + a.r.height / 2 - y) ? b : a)
    const line = books.filter((b) => Math.abs(b.r.top - nearest.r.top) < 6)
    const after = line.find((b) => x < b.r.left + b.r.width / 2)
    return spotOf(key, after ? after.i : line[line.length - 1].i + 1)
  }

  function onPress(id: string, e: React.PointerEvent, source: Press['source']) {
    if (e.button !== 0) return
    if (source !== 'tray') e.preventDefault()
    press.current = { id, x: e.clientX, y: e.clientY, source, started: false }
  }

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const p = press.current
      if (!p) return
      const dx = e.clientX - p.x
      const dy = e.clientY - p.y
      if (!p.started) {
        if (Math.hypot(dx, dy) < 8) return
        // Dans le tiroir, un geste horizontal fait défiler les objets
        if (p.source === 'tray' && Math.abs(dx) > Math.abs(dy)) { press.current = null; return }
        const deco = decorationOf(p.id)
        if (!mine(p.id) || deco?.hanging) { press.current = null; return }
        p.started = true
        setDragging(p.id)
        setSelected(null)
      }
      e.preventDefault()
      setGhost({ x: e.clientX, y: e.clientY })
      setTarget(targetAt(e.clientX, e.clientY))
      // Près des bords : l'étagère défile toute seule
      const box = scroller.current?.getBoundingClientRect()
      if (box && e.clientY < box.top + 50) scroller.current?.scrollBy(0, -14)
      if (box && e.clientY > box.bottom - 50) scroller.current?.scrollBy(0, 14)
    }
    const up = (e: PointerEvent) => {
      const p = press.current
      press.current = null
      if (!p) return
      if (p.started) {
        const t = targetAt(e.clientX, e.clientY)
        if (t === TRAY) putAway(p.id)
        else if (t) place(p.id, t)
        setDragging(null)
        setTarget(null)
        setGhost(null)
      } else if (p.source === 'tray') {
        const deco = decorationOf(p.id)
        if (deco) touchTile(deco)
      } else {
        setSelected(selected === p.id ? null : p.id)
      }
    }
    const cancel = () => {
      press.current = null
      setDragging(null)
      setTarget(null)
      setGhost(null)
    }
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  })

  // ---- Fermer ----
  const dirty = JSON.stringify(draft.shelf) !== JSON.stringify(initial.current.shelf)
    || JSON.stringify(draft.decorations.map(({ id, ...rest }) => [id, rest]))
      !== JSON.stringify(profile.decorations.map(({ id, ...rest }) => [id, rest]))
  function cancelAll() {
    if (dirty && !window.confirm('Abandonner tes changements ?')) return
    onClose()
  }
  async function save() {
    setSaving(true)
    try {
      await updateShelfAndDecorations(profile.uid, { ...draft.shelf, plaque: draft.shelf.plaque.trim() }, draft.decorations)
      showToast('Bibliothèque enregistrée ✨')
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const price = (p: number | undefined, unlockAt: number | undefined, owned: boolean) =>
    !p || owned ? null : readCount < (unlockAt ?? 0) ? (
      <span className="swatch-price">🔒 {unlockAt}</span>
    ) : (
      <span className="swatch-price"><BookmarkIcon size={11} /> {p}</span>
    )

  const selectedDeco = selected ? decorationOf(selected) : undefined
  const draggedDeco = dragging ? decorationOf(dragging) : undefined

  return (
    <div className="studio" role="dialog" aria-modal="true" aria-label="Décorer ma bibliothèque">
      <header className="studio-bar">
        <button className="btn small-btn" onClick={cancelAll}>Annuler</button>
        <strong>Décorer</strong>
        <span className="balance"><BookmarkIcon size={16} /> {balance}</span>
        <button className="btn btn-primary small-btn" onClick={save} disabled={saving}>{saving ? '…' : 'Terminé'}</button>
      </header>

      <div className="studio-shelf" ref={scroller}>
        <Bookshelf
          entries={entries}
          decorations={draft.decorations}
          title="Mon étagère"
          settings={draft.shelf}
          studio={{ dragging, target, selected, onPress: (id, e) => onPress(id, e, 'shelf') }}
        />
      </div>

      <section className={target === TRAY ? 'studio-tray card drop-here' : 'studio-tray card'}>
        {/* Pendant un glissement, le tiroir garde sa taille : un message s'affiche par-dessus */}
        {dragging && (
          <p className="studio-drop-hint">{target === TRAY ? 'Lâche ici pour le ranger dans le tiroir' : 'Lâche-le sur l’étagère, ou ici pour le ranger'}</p>
        )}
        {selectedDeco ? (
          <DecoEditor
            deco={selectedDeco}
            owned={mine(selectedDeco.id)}
            read={read}
            palette={draft.shelf.palette}
            uid={profile.uid}
            onChange={(changes) => updateDeco(selectedDeco.id, changes)}
            onPress={(e) => onPress(selectedDeco.id, e, 'editor')}
            onPlaceTop={() => place(selectedDeco.id, TOP)}
            onPutAway={() => putAway(selectedDeco.id)}
            onClose={() => setSelected(null)}
          />
        ) : (
          <>
            <div className="drawer-tabs">
              {TABS.map((t) => (
                <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>{t.label}</button>
              ))}
            </div>

            {tab === 'objects' && (
              <>
                <div className="family-chips">
                  {FAMILIES.map((f) => (
                    <button key={f.id} className={family === f.id ? 'chip active' : 'chip'} onClick={() => setFamily(f.id)}>{f.label}</button>
                  ))}
                </div>
                <div className="drawer-row">
                  {DECORATIONS.filter((d) => d.family === family).map((d) => {
                    const owned = mine(d.id)
                    const locked = !owned && (readCount < d.unlockAt || !inSeason(d))
                    return (
                      <button key={d.id}
                        className={['tile', locked && 'locked', owned?.placed && 'on-shelf'].filter(Boolean).join(' ')}
                        onPointerDown={(e) => onPress(d.id, e, 'tray')}
                        onKeyDown={(e) => e.key === 'Enter' && touchTile(d)}>
                        <DecorationArt id={d.id} size={44} variant={owned?.variant} extra={extraFor(owned, read, draft.shelf.palette)} />
                        <span>{d.name}</span>
                        {owned?.placed && <span className="tile-badge">posé</span>}
                        {!owned && !inSeason(d) ? <span className="swatch-price">🗓️</span> : price(d.price, d.unlockAt, !!owned)}
                      </button>
                    )
                  })}
                </div>
                <p className="muted small studio-hint">
                  {family === 'season' ? 'Les objets de saison ne s’achètent qu’à leur période, mais restent à toi toute l’année. ' : ''}
                  Fais glisser un objet vers l’étagère, ou touche-le pour choisir sa couleur.
                </p>
              </>
            )}

            {tab === 'wood' && (
              <div className="drawer-row">
                {WOODS.map((w) => (
                  <button key={w.id} className={draft.shelf.wood === w.id ? 'tile active' : 'tile'} onClick={() => chooseStyle(w, 'wood')}>
                    <span className="swatch-sample" style={{ background: `linear-gradient(${w.wood} 0 60%, ${w.woodDark} 60%)` }} />
                    <span>{w.label}</span>
                    {price(w.price, w.unlockAt, ownsStyle(w.id))}
                  </button>
                ))}
              </div>
            )}
            {tab === 'wall' && (
              <div className="drawer-row">
                {WALLS.map((w) => (
                  <button key={w.id} className={draft.shelf.wall === w.id ? 'tile active' : 'tile'} onClick={() => chooseStyle(w, 'wall')}>
                    <span className="swatch-sample" style={{ background: `${w.pattern === 'none' ? '' : `${w.pattern}, `}${w.back ?? '#5c3f2b'}` }} />
                    <span>{w.label}</span>
                    {price(w.price, w.unlockAt, ownsStyle(w.id))}
                  </button>
                ))}
              </div>
            )}
            {tab === 'palette' && (
              <div className="drawer-row">
                {PALETTES.map((p) => (
                  <button key={p.id} className={draft.shelf.palette === p.id ? 'tile active' : 'tile'} onClick={() => setShelf({ palette: p.id })}>
                    <span className="swatch-sample palette-sample">{p.colors.map((c) => <i key={c} style={{ background: c }} />)}</span>
                    <span>{p.label}</span>
                  </button>
                ))}
              </div>
            )}
            {tab === 'order' && (
              <div className="drawer-row">
                {ORDERS.map((o) => (
                  <button key={o.id} className={draft.shelf.order === o.id ? 'chip active' : 'chip'} onClick={() => setOrder(o.id)}>{o.label}</button>
                ))}
              </div>
            )}
            {tab === 'plaque' && (
              <div className="plaque-editor">
                <label className="plaque-field">
                  <span>Le texte de ta plaque</span>
                  <input value={draft.shelf.plaque} maxLength={MAX_PLAQUE} placeholder="La pile à lire infinie"
                    onChange={(e) => setShelf({ plaque: e.target.value })} />
                  <span className="muted small">{draft.shelf.plaque.length}/{MAX_PLAQUE} · vide = pas de plaque</span>
                </label>
                <div className="drawer-row plaque-styles">
                  {PLAQUE_STYLES.map((p) => (
                    <button key={p.id} className={(draft.shelf.plaqueStyle ?? 'brass') === p.id ? 'tile active' : 'tile'}
                      onClick={() => setShelf({ plaqueStyle: p.id })}>
                      <span className={`plaque plaque-${p.id} plaque-sample`}>{draft.shelf.plaque.trim() || 'Blossom'}</span>
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* L'objet qui suit le doigt pendant qu'on le fait glisser */}
      {ghost && draggedDeco && (
        <div className="drag-ghost" style={{ left: ghost.x, top: ghost.y }}>
          <DecorationArt id={draggedDeco.id} size={56} variant={mine(draggedDeco.id)?.variant}
            extra={extraFor(mine(draggedDeco.id), read, draft.shelf.palette)} />
        </div>
      )}
    </div>
  )
}

// Les réglages d'un objet : sa couleur, et pour les objets « perso » ce qu'ils montrent
function DecoEditor({ deco, owned, read, palette, uid, onChange, onPress, onPlaceTop, onPutAway, onClose }: {
  deco: Decoration
  owned: OwnedDecoration | undefined
  read: UserBook[]
  palette: ShelfSettings['palette']
  uid: string
  onChange: (changes: Partial<OwnedDecoration>) => void
  onPress: (e: React.PointerEvent) => void
  onPlaceTop: () => void
  onPutAway: () => void
  onClose: () => void
}) {
  const [quotes, setQuotes] = useState<Quote[]>([])
  useEffect(() => (deco.id === 'frame' ? subscribeToUserQuotes(uid, setQuotes) : undefined), [deco.id, uid])
  if (!owned) return null
  const favorites = [...read].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).slice(0, 20)

  return (
    <div className="deco-editor">
      <div className="deco-editor-head">
        <button className="link-button" onClick={onClose}>‹ Objets</button>
        <strong>{deco.name}</strong>
        <button className="btn btn-primary small-btn" onClick={onClose}>OK</button>
      </div>

      <div className="deco-editor-main">
        <span className={deco.hanging ? 'deco-preview' : 'deco-preview draggable'} onPointerDown={deco.hanging ? undefined : onPress}
          title={deco.hanging ? undefined : 'Fais-moi glisser sur l’étagère'}>
          <DecorationArt id={deco.id} size={64} variant={owned.variant} extra={extraFor(owned, read, palette)} />
        </span>
        <div className="variant-row">
          {deco.variants.map((v) => (
            <button key={v.id} className={(owned.variant ?? deco.variants[0].id) === v.id ? 'variant active' : 'variant'}
              onClick={() => onChange({ variant: v.id })}>
              <DecorationArt id={deco.id} size={34} variant={v.id} extra={extraFor({ ...owned, variant: v.id }, read, palette)} />
              <span>{v.label}</span>
            </button>
          ))}
        </div>
      </div>

      {deco.id === 'frame' && (
        <div className="deco-content">
          <p className="small"><strong>Dans le cadre</strong></p>
          <div className="emoji-grid">
            {FRAME_EMOJIS.map((e) => (
              <button key={e} className={!owned.quote && owned.emoji === e ? 'active' : ''} onClick={() => onChange({ emoji: e, quote: undefined })}>{e}</button>
            ))}
          </div>
          {quotes.length > 0 && (
            <>
              <p className="small">… ou une de tes citations (on la lit en touchant le cadre)</p>
              <ul className="quote-picker">
                {quotes.slice(0, 8).map((q) => (
                  <li key={q.id}>
                    <button className={owned.quote === q.text ? 'active' : ''} onClick={() => onChange({ quote: q.text.slice(0, 200), emoji: undefined })}>
                      « {q.text.length > 90 ? `${q.text.slice(0, 90)}…` : q.text} » <span className="muted">· {q.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {deco.id === 'showcase' && (
        <div className="deco-content">
          <p className="small"><strong>Le livre en vitrine</strong></p>
          {favorites.length === 0 ? <p className="muted small">Finis un premier livre pour l’exposer ici.</p> : (
            <div className="answer-favorites">
              {favorites.map((b) => (
                <button key={b.workId} className={owned.bookId === b.workId ? 'cover-pick active' : 'cover-pick'} onClick={() => onChange({ bookId: b.workId })} title={b.title}>
                  <BookCover url={b.coverUrl} title={b.title} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="row-buttons left">
        {deco.hanging ? (
          <button className="btn small-btn" onClick={() => onChange({ placed: !owned.placed })}>{owned.placed ? 'Décrocher' : 'Suspendre'}</button>
        ) : owned.placed ? (
          <button className="btn small-btn" onClick={onPutAway}>Ranger dans le tiroir</button>
        ) : (
          <>
            <button className="btn small-btn" onClick={onPlaceTop}>Poser sur le dessus</button>
            <span className="muted small">ou fais-le glisser sur l’étagère</span>
          </>
        )}
      </div>
    </div>
  )
}
