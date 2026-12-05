import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import { spineFor } from './spines'
import { DecorationArt, decorationOf, garlandBackground, type Extra } from './decorations'
import type { OwnedDecoration } from '../users/useUsers'
import { formatRating, type UserBook } from '../shelves/types'
import { formatDate } from '../utils/format'
import { bookcaseStyle, DEFAULT_SHELF, type ShelfSettings } from './styles'
import { buildFloors, placeDecorations, spotOf, TOP } from './arrange'

// L'atelier « Décorer » (voir DecorateStudio) : un objet qu'on fait glisser, et l'endroit
// où il atterrirait (les livres s'écartent pour lui laisser une place).
export type StudioMode = {
  dragging: string | null
  target: string | null                 // « top » ou « étage@n »
  selected: string | null
  onPress: (id: string, e: React.PointerEvent) => void
}

type Props = {
  entries: UserBook[]
  decorations: OwnedDecoration[]
  title: string
  settings?: ShelfSettings    // l'apparence choisie par la propriétaire de l'étagère
  action?: React.ReactNode    // ex. bouton « Décorer » sur ton propre profil
  studio?: StudioMode
}

const VISIBLE_FLOORS = 4

// Ce qu'affiche un objet « perso » : l'emoji du cadre, la couverture en vitrine,
// les couleurs des livres de la pile
export function extraFor(owned: OwnedDecoration | undefined, read: UserBook[], palette: ShelfSettings['palette']): Extra {
  if (!owned) return {}
  if (owned.id === 'frame') return owned.quote ? { quote: true } : { emoji: owned.emoji }
  if (owned.id === 'showcase') return { coverUrl: read.find((e) => e.workId === owned.bookId)?.coverUrl ?? null }
  if (owned.id === 'stack') {
    const books = owned.variant === 'recent'
      ? [...read].sort((a, b) => (b.finishedAt?.toMillis() ?? 0) - (a.finishedAt?.toMillis() ?? 0))
      : [...read].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    return { spines: books.slice(0, 4).map((e) => spineFor(e, palette).color) }
  }
  return {}
}

// La bibliothèque : un meuble avec un dessus (où poser des objets), des étages étiquetés
// (une année, un genre, une note…) et une tranche par livre lu.
export default function Bookshelf({ entries, decorations, title, settings = DEFAULT_SHELF, action, studio }: Props) {
  const read = entries.filter((e) => e.status === 'read')
  const [selected, setSelected] = useState<string | null>(null)   // livre ou objet touché (hors atelier)
  const [showAll, setShowAll] = useState(false)

  const floors = buildFloors(read, settings)
  const shown = showAll || studio ? floors : floors.slice(0, VISIBLE_FLOORS)
  const placed = decorations.filter((d) => d.placed && decorationOf(d.id))
  const garland = placed.find((d) => decorationOf(d.id)?.hanging)
  const objects = placed.filter((d) => !decorationOf(d.id)?.hanging && d.id !== studio?.dragging).map((d) => d.id)
  const placement = placeDecorations(floors, objects, settings.spots)
  const owned = (id: string) => decorations.find((d) => d.id === id)
  const pickedBook = read.find((e) => e.workId === selected)
  const pickedDeco = selected ? owned(selected) : undefined

  // L'espace qui s'ouvre là où l'objet va atterrir
  const gap = (spot: string) => (studio?.dragging && studio.target === spot ? <span key={`gap-${spot}`} className="drop-gap" /> : null)

  const deco = (id: string) => {
    const mine = owned(id)
    const art = <DecorationArt id={id} size={44} variant={mine?.variant} extra={extraFor(mine, read, settings.palette)} />
    const name = decorationOf(id)?.name
    if (studio) {
      return (
        <button key={`deco-${id}`} data-deco={id} aria-label={`Déplacer ${name}`}
          className={studio.selected === id ? 'shelf-slot deco movable selected' : 'shelf-slot deco movable'}
          onPointerDown={(e) => studio.onPress(id, e)}>
          {art}
        </button>
      )
    }
    // Un cadre avec une citation ou un livre en vitrine : on peut toucher pour voir
    const clickable = (id === 'frame' && mine?.quote) || (id === 'showcase' && mine?.bookId)
    return clickable ? (
      <button key={`deco-${id}`} className="shelf-slot deco tappable" title={name} onClick={() => setSelected(selected === id ? null : id)}>{art}</button>
    ) : (
      <span key={`deco-${id}`} className="shelf-slot deco" title={name}>{art}</span>
    )
  }

  return (
    <section className="shelf-section">
      <div className="shelf-head">
        <h2 className="section-title big">{title}</h2>
        <span className="muted small">{read.length} livre{read.length > 1 ? 's' : ''}</span>
        {action}
      </div>

      <div className={studio ? 'furniture decorating' : 'furniture'} style={bookcaseStyle(settings)}>
        {/* Le dessus du meuble */}
        <div className="case-top" data-floor-key={TOP}>
          {placement.top.map(deco)}
          {gap(TOP)}
        </div>
        <div className="case-crown" />

        <div className={garland ? 'bookcase with-garland' : 'bookcase'}>
          {garland && (
            <span className="garland" aria-hidden style={{ background: garlandBackground(garland.variant) }} />
          )}
          {settings.plaque && <span className={`plaque plaque-${settings.plaqueStyle ?? 'brass'}`}>{settings.plaque}</span>}

          {floors.length === 0 ? (
            <div className="floor">
              <p className="shelf-empty">Chaque livre terminé viendra se ranger ici.</p>
            </div>
          ) : (
            shown.map((floor) => {
              const decosAt = placement.onFloor.get(floor.key)
              return (
                <div key={floor.key} className="floor">
                  <div className="shelf-items" data-floor-key={floor.key}>
                    {floor.books.map((entry, i) => (
                      <Fragment key={entry.workId}>
                        {decosAt?.get(i)?.map(deco)}
                        {gap(spotOf(floor.key, i))}
                        <SpineButton
                          entry={entry}
                          index={i}
                          palette={settings.palette}
                          selected={selected === entry.workId}
                          disabled={!!studio}
                          onClick={() => setSelected(selected === entry.workId ? null : entry.workId)}
                        />
                      </Fragment>
                    ))}
                    {decosAt?.get(floor.books.length)?.map(deco)}
                    {gap(spotOf(floor.key, floor.books.length))}
                  </div>
                  {floor.label && <span className="floor-label">{floor.label}</span>}
                </div>
              )
            })
          )}
        </div>
        <div className="case-feet"><i /><i /></div>
      </div>

      {floors.length > VISIBLE_FLOORS && !studio && (
        <button className="link-button shelf-more" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Replier la bibliothèque' : `Voir toute la bibliothèque (${floors.length} étages)`}
        </button>
      )}

      {pickedBook && !studio && (
        <div className="shelf-card card">
          <span className="shelf-card-spine" style={{ background: spineFor(pickedBook, settings.palette).color }} />
          <div>
            <Link to={`/livre/${pickedBook.workId}`} className="feed-book">{pickedBook.title}</Link>
            <p className="small muted">
              {pickedBook.authors.join(', ')}
              {spineFor(pickedBook).genreLabel ? ` · ${spineFor(pickedBook).genreLabel}` : ''}
            </p>
            <p className="small muted">
              {pickedBook.finishedAt ? `Fini le ${formatDate(pickedBook.finishedAt)}` : ''}
              {pickedBook.rating ? ` · ${formatRating(pickedBook.rating)}★` : ''}
            </p>
          </div>
        </div>
      )}
      {pickedDeco?.quote && !studio && (
        <blockquote className="shelf-card card shelf-quote">« {pickedDeco.quote} »</blockquote>
      )}
      {pickedDeco?.id === 'showcase' && pickedDeco.bookId && !studio && (() => {
        const book = read.find((e) => e.workId === pickedDeco.bookId)
        return book ? (
          <div className="shelf-card card">
            <div>
              <p className="small muted">En vitrine</p>
              <Link to={`/livre/${book.workId}`} className="feed-book">{book.title}</Link>
              <p className="small muted">{book.authors.join(', ')}{book.rating ? ` · ${formatRating(book.rating)}★` : ''}</p>
            </div>
          </div>
        ) : null
      })()}
    </section>
  )
}

function SpineButton({ entry, index, palette, selected, disabled, onClick }: {
  entry: UserBook; index: number; palette: ShelfSettings['palette']; selected: boolean; disabled: boolean; onClick: () => void
}) {
  const s = spineFor(entry, palette)
  return (
    <button
      className={selected ? 'shelf-slot spine selected' : 'shelf-slot spine'}
      data-book-index={index}
      onClick={onClick}
      disabled={disabled}
      title={entry.title}
      aria-label={entry.title}
      style={{ animationDelay: `${Math.min(index, 30) * 0.03}s` }}
    >
      <svg width={s.width} height={s.height} viewBox={`0 0 ${s.width} ${s.height}`}>
        <rect width={s.width} height={s.height} rx="2" fill={s.color} />
        {/* Reflet sur le bord gauche, bandes en haut et en bas */}
        <rect width="2.5" height={s.height} fill="#fff" opacity="0.18" />
        <rect y="7" width={s.width} height="3" fill="#000" opacity="0.18" />
        <rect y={s.height - 10} width={s.width} height="3" fill="#000" opacity="0.18" />
        {s.pattern === 1 && <rect x={s.width / 2 - 2} y={s.height / 2 - 8} width="4" height="16" rx="2" fill="#fff" opacity="0.35" />}
        {s.pattern === 2 && <circle cx={s.width / 2} cy={s.height / 2} r={Math.min(4, s.width / 4)} fill="#fff" opacity="0.35" />}
        {/* Lettrage doré pour les coups de cœur */}
        {s.gold && (
          <>
            <rect y="13" width={s.width} height="2" fill="#f2c35b" />
            <rect y={s.height - 15} width={s.width} height="2" fill="#f2c35b" />
          </>
        )}
      </svg>
    </button>
  )
}
