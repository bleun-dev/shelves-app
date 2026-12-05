import { useEffect, useState } from 'react'
import Avatar from './Avatar'
import StarRating from './StarRating'
import { DecorationArt } from '../shelf/decorations'

// Les petites démos animées du mini-tuto : chacune rejoue en boucle le geste principal
// d'un onglet, avec de faux livres. Rien n'est enregistré.

// Avance d'une étape toutes les `ms` millisecondes, et recommence au début
function usePhase(count: number, ms: number) {
  const [phase, setPhase] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setPhase((p) => (p + 1) % count), ms)
    return () => clearInterval(timer)
  }, [count, ms])
  return phase
}

// Une fausse couverture de livre
function Cover({ color, title, small }: { color: string; title: string; small?: boolean }) {
  return (
    <span className={small ? 'demo-cover small' : 'demo-cover'} style={{ background: color }}>
      <span>{title}</span>
    </span>
  )
}

const Caption = ({ children }: { children: React.ReactNode }) => (
  <p key={String(children)} className="demo-caption">{children}</p>
)

// ---- Bibliothèque : un livre passe d'une liste à l'autre, puis rejoint une collection ----
export function LibraryDemo() {
  const phase = usePhase(5, 1600)
  const status = phase === 0 ? 'to_read' : phase === 1 ? 'reading' : 'read'
  const tabs = [['to_read', 'À lire', 3], ['reading', 'En cours', 1], ['read', 'Lu', 12], ['abandoned', 'Abandonné', 1]] as const
  return (
    <div className="demo">
      <div className="demo-tabs">
        {tabs.map(([id, label, count]) => (
          <span key={id} className={status === id ? 'active' : ''}>
            {label} <b>{count + (status === id ? 1 : 0)}</b>
          </span>
        ))}
      </div>
      {/* Toujours là (invisible avant la fin) pour que la carte ne change pas de taille */}
      <div className={phase === 4 ? 'demo-collections' : 'demo-collections hidden'} key={phase === 4 ? 'on' : 'off'}>
        <span>Tout</span><span className="active">#coups-de-cœur</span><span>#été</span>
      </div>
      <div className="demo-book">
        <Cover color="#8a6bb8" title="Circé" />
        <div className="demo-book-body">
          <strong>Circé</strong>
          <span className="muted small">Madeline Miller</span>
          <span key={status} className={`pill tag-${status} pill-tag tapped demo-status`}>
            {tabs.find(([id]) => id === status)?.[1]}
          </span>
          {status === 'reading' && <span className="demo-progress"><i /></span>}
          {phase >= 3 && <span className="demo-tag">#coups-de-cœur</span>}
        </div>
      </div>
      <Caption>
        {[
          'Ajoute un livre à ta liste « À lire »…',
          '… passe-le « En cours » quand tu le commences.',
          '« Lu » : la date de fin s’inscrit toute seule.',
          'Range-le aussi dans tes collections…',
          '… pour les retrouver d’un coup d’œil.',
        ][phase]}
      </Caption>
    </div>
  )
}

// ---- Chercher : un titre, puis un auteur ----
export function SearchDemo() {
  const phase = usePhase(8, 1000)
  const typed = ['', 'La gu', 'La guerre des pavots', 'La guerre des pavots', '', 'Kua', 'Kuang', 'Kuang'][phase]
  return (
    <div className="demo">
      <div className="demo-search">
        <span className="demo-input">{typed}<i className="demo-caret" /></span>
        <span className="demo-scan">📷</span>
      </div>
      <div className="demo-results">
        {phase === 3 && (
          <div className="demo-result tapped">
            <Cover color="#c8674b" title="" small />
            <span><strong>La Guerre des pavots</strong><br /><span className="muted small">R. F. Kuang · 2018</span></span>
          </div>
        )}
        {phase >= 6 && (
          <>
            <div className={phase === 7 ? 'demo-result tapped' : 'demo-result'}>
              <span className="demo-author">RK</span>
              <span><strong>R. F. Kuang</strong><br /><span className="muted small">Voir tous ses livres →</span></span>
            </div>
            <div className="demo-result">
              <Cover color="#3f6b55" title="" small />
              <span><strong>Babel</strong><br /><span className="muted small">R. F. Kuang · 2022</span></span>
            </div>
          </>
        )}
      </div>
      <Caption>{phase < 4 ? 'Tape le titre d’un livre, en français ou en VO…' : '… ou le nom d’un auteur pour voir toute sa bibliographie.'}</Caption>
    </div>
  )
}

// ---- Fiche livre : l'avis des amies, une citation, une recommandation, une lecture commune ----
// (livre et citation inventés pour la démo)
export function BookDemo() {
  const phase = usePhase(5, 1700)
  return (
    <div className="demo">
      <div className="demo-page">
        <div className="demo-page-head">
          <Cover color="#3f6b55" title="L’Herbier" small />
          <span><strong>L’Herbier des tempêtes</strong><br /><span className="muted small">Jeanne Arvel</span></span>
        </div>
        <div key={phase} className="demo-section">
          {phase === 0 && (
            <div className="demo-friend">
              <Avatar avatarId="owl" size="small" />
              <span><strong>Léa</strong> <StarRating value={9} size="small" /><br />Une merveille, j’ai pleuré à la fin.</span>
            </div>
          )}
          {phase === 1 && <blockquote className="demo-quote">« Chaque livre fini laisse une lampe allumée quelque part. »<span>p. 112</span></blockquote>}
          {phase === 2 && (
            <>
              <span className="demo-action tapped">🎁 Recommander à un ami</span>
              <span className="demo-sent">Envoyé à Clara 💌</span>
            </>
          )}
          {phase >= 3 && (
            <>
              <span className={phase === 3 ? 'demo-action tapped' : 'demo-action'}>📖 Lecture commune</span>
              {phase === 4 && (
                <span className="demo-buddy">
                  <Avatar avatarId="cat" size="small" /><Avatar avatarId="owl" size="small" />
                  Toi p. 45 · Léa p. 60
                </span>
              )}
            </>
          )}
        </div>
      </div>
      <Caption>
        {[
          'Découvre ce qu’en ont pensé tes amies…',
          '… garde tes citations préférées…',
          '… recommande-le à une amie…',
          '… ou lisez-le ensemble, au même rythme.',
          '… ou lisez-le ensemble, au même rythme.',
        ][phase]}
      </Caption>
    </div>
  )
}

// ---- Activité : une amie finit un livre, on réagit et on commente ----
export function ActivityDemo() {
  const phase = usePhase(5, 1300)
  return (
    <div className="demo">
      <div className="demo-feed">
        <Avatar avatarId="owl" size="small" />
        <div>
          <p><strong>Léa</strong> a fini <span className="feed-book">Circé</span> · 4,5★</p>
          <div className="demo-reactions">
            <span className={phase >= 1 ? 'demo-reaction on' : 'demo-reaction'}>❤️ {phase >= 1 ? 2 : 1}</span>
            <span className="demo-reaction">🔥 1</span>
          </div>
          {phase >= 2 && <p className="demo-comment"><strong>Toi</strong> Je le commence ce soir !</p>}
        </div>
      </div>
      <Caption>{phase === 0 ? 'Le fil montre ce que lisent tes amies.' : phase === 1 ? 'Réagis d’un emoji…' : '… ou laisse-lui un petit mot.'}</Caption>
    </div>
  )
}

// ---- Pour toi : une recommandation reçue, puis une suggestion rangée avec le menu ⋯ ----
export function ForYouDemo() {
  const phase = usePhase(5, 1400)
  return (
    <div className="demo">
      {phase < 2 ? (
        <div className="demo-feed">
          <Avatar avatarId="cat" size="small" />
          <div>
            <p><strong>Clara</strong> te recommande <span className="feed-book">Le Prieuré de l’oranger</span></p>
            <p className="rec-message">Des dragons et des reines, c’est pour toi !</p>
          </div>
        </div>
      ) : (
        <div className="demo-suggest">
          <span className="demo-row-title">Parce que tu as aimé Circé</span>
          <div className="demo-suggest-item">
            <Cover color="#e3b04b" title="Babel" />
            <span className={phase === 2 ? 'demo-more tapped' : 'demo-more'}>{phase >= 3 ? '✕' : '⋯'}</span>
            {phase >= 3 && (
              <span className="demo-menu">
                <span className={phase === 4 ? 'tapped' : ''}>À lire</span>
                <span>Déjà lu</span>
                <span className="quiet">Pas pour moi</span>
              </span>
            )}
          </div>
          <Cover color="#4f86b0" title="Piranèse" />
          <Cover color="#8e3a3a" title="Rebecca" />
        </div>
      )}
      <Caption>
        {phase < 2 ? 'Les livres que tes amies t’envoient, avec leur message…' : '… et des idées choisies d’après tes lectures.'}
      </Caption>
    </div>
  )
}

// ---- Profil : la bibliothèque se remplit au fil des lectures, puis se personnalise ----
export function ProfileDemo() {
  const phase = usePhase(6, 1300)
  const styled = phase >= 4
  const spines = [['#df8fa6', 44], ['#4f86b0', 52], ['#8a6bb8', 50], ['#e3b04b', 46]] as const
  return (
    <div className="demo">
      <div className={styled ? 'demo-case styled' : 'demo-case'}>
        <div className="demo-case-top">{phase >= 5 && <span className="demo-deco"><DecorationArt id="candle" size={34} /></span>}</div>
        <div className="demo-case-floor">
          {spines.slice(0, Math.min(4, phase + 1)).map(([color, h], i) => (
            <span key={i} className="demo-spine arrive" style={{ background: color, height: h }} />
          ))}
          <span className="demo-floor-label">2026</span>
        </div>
      </div>
      <Caption>
        {phase < 4 ? 'Chaque livre lu prend sa place sur ton étagère…' : '… que tu décores à ton goût : bois, fond, objets…'}
      </Caption>
    </div>
  )
}
