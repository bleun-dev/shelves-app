import { useCurrentUser } from '../../auth/AuthContext'
import type { BookSummary } from '../../books'
import { useUserEntries } from '../../shelves/useUserEntries'
import { newlyUnlocked } from '../../shelf/points'
import { DecorationArt } from '../../shelf/decorations'
import { EARN } from '../../shelf/points'
import { BooksIcon, LeafIcon } from '../../ui/icons'
import { restoreEntry, setStatus } from '../../shelves/userBooks'
import { STATUSES, STATUS_LABELS, type Status, type UserBook } from '../../shelves/types'
import { celebrate } from '../../ui/celebrate'
import { showToast } from '../../ui/toast'

type ShelfBook = BookSummary & { subjects?: string[]; pageCount?: number | null }

// Les 4 statuts comme des étiquettes qu'on accroche au livre.
// Choisir une étiquette la « tamponne » sur la couverture, avec un message « Annuler »
// pendant 5 secondes. Finir un livre le range sur ton étagère et rapporte des marque-pages.
export default function StatusTags({ book, mine }: { book: ShelfBook; mine: UserBook | null }) {
  const me = useCurrentUser()
  const { entries } = useUserEntries(me.uid)
  const readCount = entries.filter((e) => e.status === 'read').length

  async function choose(status: Status) {
    if (mine?.status === status) return
    const previous = mine
    await setStatus(me.uid, book, previous, status)
    showToast(`Étiquette « ${STATUS_LABELS[status]} » posée`, {
      label: 'Annuler',
      run: () => restoreEntry(me.uid, previous?.workId ?? book.workId, previous),
    })

    if (status === 'read') {
      // Un palier franchi débloque une décoration : on le fête en priorité
      const unlocked = newlyUnlocked(readCount, readCount + 1)[0]
      celebrate(
        unlocked
          ? {
              title: 'Nouvelle décoration débloquée !',
              subtitle: `${readCount + 1} livres lus : « ${unlocked.name} » t'attend dans « Décorer », sur ton profil.`,
              art: <DecorationArt id={unlocked.id} size={110} />,
              falling: 'petal',
            }
          : {
              title: 'Livre terminé !',
              subtitle: `Il rejoint ton étagère. +${EARN.bookRead} marque-pages`,
              art: <BookSpineArt />,
            },
      )
    } else if (status === 'reading') {
      celebrate({ title: 'Bonne lecture !', subtitle: book.title, art: <BooksIcon size={70} />, falling: 'leaf' })
    }
  }

  return (
    <div className="status-tags" role="radiogroup" aria-label="Statut de lecture">
      {STATUSES.map((s) => (
        <button
          key={s}
          role="radio"
          aria-checked={mine?.status === s}
          className={`status-tag tag-${s}${mine?.status === s ? ' active' : ''}`}
          onClick={() => choose(s)}
        >
          <span className="tag-hole" aria-hidden />
          {STATUS_LABELS[s]}
        </button>
      ))}
    </div>
  )
}

// L'étiquette accrochée à la couverture. `key` = statut : elle rejoue l'animation
// « tampon » à chaque changement.
export function CoverTag({ status }: { status: Status }) {
  return (
    <span key={status} className={`cover-tag tag-${status}`}>
      {status === 'read' ? <LeafIcon size={14} /> : <BooksIcon size={14} />}
      {STATUS_LABELS[status]}
    </span>
  )
}

// Un petit livre qui se range, pour la célébration
function BookSpineArt() {
  return (
    <svg width="110" height="110" viewBox="0 0 40 40" aria-hidden>
      <rect x="6" y="36" width="28" height="3" rx="1" fill="#9a6b42" />
      <rect x="8" y="12" width="6" height="24" rx="1" fill="#8a6bb8" />
      <rect x="15" y="8" width="7" height="28" rx="1" fill="#c8674b" />
      <rect x="15" y="12" width="7" height="1.5" fill="#f2c35b" />
      <rect x="15" y="30" width="7" height="1.5" fill="#f2c35b" />
      <rect x="23" y="14" width="5" height="22" rx="1" fill="#6f9b5a" transform="rotate(8 25 36)" />
    </svg>
  )
}
