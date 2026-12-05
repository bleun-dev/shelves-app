import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useCurrentUser } from '../auth/AuthContext'
import Bookshelf from '../shelf/Bookshelf'
import DecorateStudio from '../shelf/DecorateStudio'
import ReadingGoal from '../components/ReadingGoal'
import ProfileWritings from '../components/ProfileWritings'
import SettingsSheet from '../components/SettingsSheet'
import { GearIcon } from '../ui/icons'
import { subscribeToBorrowed } from '../shelves/userBooks'
import { CURRENT_YEAR } from '../utils/format'
import Avatar from '../components/Avatar'
import BookCover from '../components/BookCover'
import ProfileCard from '../components/ProfileCard'
import { GENRES } from '../books/genres'
import { useUserEntries } from '../shelves/useUserEntries'
import type { UserBook } from '../shelves/types'
import { AVATARS, type AvatarId } from '../users/avatars'
import { updateProfile, useUsers, type Favorite, type UserProfile } from '../users/useUsers'
import { ProfileSkeleton } from '../components/Skeleton'

const MAX_BIO = 300
const MAX_FAVORITES = 5
const MAX_GENRES = 5

export default function ProfilePage() {
  const user = useCurrentUser()
  const profile = useUsers().get(user.uid)
  const { entries } = useUserEntries(user.uid)
  // /profil?modifier=1 ouvre directement le formulaire ; /profil?parametres=1 les paramètres
  // (lien « changer » de la langue, dans la recherche)
  const [params] = useSearchParams()
  const [editing, setEditing] = useState(params.get('modifier') === '1')
  const [settingsOpen, setSettingsOpen] = useState(params.get('parametres') === '1')
  // L'atelier « Décorer » (plein écran) est ouvert
  const [decorating, setDecorating] = useState(false)
  const [borrowed, setBorrowed] = useState<UserBook[]>([])
  const users = useUsers()
  useEffect(() => subscribeToBorrowed(user.uid, setBorrowed), [user.uid])

  if (!profile) return <ProfileSkeleton />
  const lent = entries.filter((e) => e.lentTo)
  const year = CURRENT_YEAR

  return (
    <>
      {editing ? (
        <ProfileEditor profile={profile} entries={entries} onDone={() => setEditing(false)} />
      ) : (
        <>
          <div className="profile-top">
            <ProfileCard profile={profile} entries={entries} />
            <button className="settings-button" aria-label="Paramètres" onClick={() => setSettingsOpen(true)}>
              <GearIcon size={22} />
            </button>
          </div>
          <ReadingGoal profile={profile} entries={entries} editable />
          <Link className="link-button recap-link" to={`/bilan/${user.uid}/${year}`}>📖 Mon bilan {year} →</Link>
        </>
      )}

      <Bookshelf
        entries={entries}
        decorations={profile.decorations}
        title="Mon étagère"
        settings={profile.shelf}
        action={!decorating && (
          <button className="chip shop-chip" onClick={() => setDecorating(true)}>🎨 Décorer</button>
        )}
      />
      {decorating && <DecorateStudio profile={profile} entries={entries} onClose={() => setDecorating(false)} />}
      <ProfileWritings uid={profile.uid} entries={entries} own />

      {(lent.length > 0 || borrowed.length > 0) && (
        <section className="card">
          <h2>Prêts en cours</h2>
          <ul className="owners">
            {lent.map((e) => (
              <li key={e.workId} className="small">
                <Link to={`/livre/${e.workId}`} className="feed-book">{e.title}</Link>
                prêté à {users.get(e.lentTo ?? '')?.name ?? '…'}
              </li>
            ))}
            {borrowed.map((e) => (
              <li key={`${e.uid}-${e.workId}`} className="small">
                <Link to={`/livre/${e.workId}`} className="feed-book">{e.title}</Link>
                emprunté à {users.get(e.uid)?.name ?? '…'}
              </li>
            ))}
          </ul>
        </section>
      )}

      {settingsOpen && <SettingsSheet profile={profile} onEdit={() => setEditing(true)} onClose={() => setSettingsOpen(false)} />}
    </>
  )
}

type EditorProps = { profile: UserProfile; entries: UserBook[]; onDone: () => void }

function ProfileEditor({ profile, entries, onDone }: EditorProps) {
  // Le formulaire travaille sur une copie : rien n'est enregistré avant « Enregistrer »
  const [name, setName] = useState(profile.name)
  const [avatarId, setAvatarId] = useState(profile.avatarId)
  const [bio, setBio] = useState(profile.bio)
  const [favorites, setFavorites] = useState<Favorite[]>(profile.favorites)
  const [genres, setGenres] = useState<string[]>(profile.favoriteGenres)
  const [saving, setSaving] = useState(false)

  // On choisit ses favoris parmi les livres lus
  const readBooks = entries.filter((e) => e.status === 'read')

  function toggleFavorite(entry: UserBook) {
    if (favorites.some((f) => f.workId === entry.workId)) {
      setFavorites(favorites.filter((f) => f.workId !== entry.workId))
    } else if (favorites.length < MAX_FAVORITES) {
      setFavorites([...favorites, { workId: entry.workId, title: entry.title, coverUrl: entry.coverUrl }])
    }
  }

  async function save() {
    setSaving(true)
    try {
      await updateProfile(profile.uid, { name: name.trim() || profile.name, avatarId, bio: bio.trim(), favorites, favoriteGenres: genres })
      onDone()
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="card">
      <h2>Mon profil</h2>

      <label className="field">
        <span>Prénom ou pseudo</span>
        <input value={name} maxLength={50} onChange={(e) => setName(e.target.value)} />
      </label>

      <div className="field">
        <span>Avatar</span>
        <div className="avatar-grid">
          {(Object.keys(AVATARS) as AvatarId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={avatarId === id ? 'avatar-choice selected' : 'avatar-choice'}
              onClick={() => setAvatarId(id)}
              aria-label={id}
            >
              <Avatar avatarId={id} />
            </button>
          ))}
        </div>
      </div>

      <label className="field">
        <span>Bio <span className="muted small">({bio.length}/{MAX_BIO})</span></span>
        <textarea value={bio} rows={3} maxLength={MAX_BIO} onChange={(e) => setBio(e.target.value)}
          placeholder="Ce que tu aimes lire…" />
      </label>

      <div className="field">
        <span>Mes genres préférés <span className="muted small">({genres.length}/{MAX_GENRES})</span></span>
        <div className="tags-filter wrap">
          {GENRES.map((g) => {
            const on = genres.includes(g.id)
            return (
              <button key={g.id} type="button" className={on ? 'chip active' : 'chip'} disabled={!on && genres.length >= MAX_GENRES}
                onClick={() => setGenres(on ? genres.filter((x) => x !== g.id) : [...genres, g.id])}>
                {g.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="field">
        <span>Mes {MAX_FAVORITES} livres préférés <span className="muted small">({favorites.length}/{MAX_FAVORITES})</span></span>
        {readBooks.length === 0 ? (
          <p className="muted small">Marque des livres comme « Lu » pour pouvoir les choisir ici.</p>
        ) : (
          <div className="favorite-picker">
            {readBooks.map((entry) => {
              const selected = favorites.some((f) => f.workId === entry.workId)
              return (
                <button
                  key={entry.workId}
                  type="button"
                  className={selected ? 'favorite-choice selected' : 'favorite-choice'}
                  disabled={!selected && favorites.length >= MAX_FAVORITES}
                  onClick={() => toggleFavorite(entry)}
                >
                  <BookCover url={entry.coverUrl} title={entry.title} size="medium" />
                  <span>{entry.title}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div className="row-buttons">
        <button className="btn" onClick={onDone} disabled={saving}>Annuler</button>
        <button className="btn btn-primary" onClick={save} disabled={saving}>
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </section>
  )
}
