import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCurrentUser } from '../auth/AuthContext'
import { useUserEntries } from '../shelves/useUserEntries'
import { keyOf, STATUS_LABELS, STATUSES } from '../shelves/types'
import { decodeFile, parseExport, type ParsedFile, type Source } from '../import/parse'
import { importRows, type ImportProgress } from '../import/importBooks'
import { removeMissing, saveMissing, useMissing, type MissingBook } from '../import/missing'
import { EARN } from '../shelf/points'
import { celebrate } from '../ui/celebrate'

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

const HOW_TO: Record<Source, { name: string; steps: React.ReactNode[]; link: string }> = {
  goodreads: {
    name: 'Goodreads',
    link: 'https://www.goodreads.com/review/import',
    steps: [
      <>Sur goodreads.com (depuis un ordinateur ou le navigateur du téléphone), ouvre <strong>My Books</strong>.</>,
      <>Dans la colonne de gauche, en bas : <strong>Import and export</strong>.</>,
      <>Clique sur <strong>Export Library</strong>, attends quelques secondes, puis télécharge le fichier <em>goodreads_library_export.csv</em>.</>,
    ],
  },
  babelio: {
    name: 'Babelio',
    link: 'https://www.babelio.com/export_bib.php',
    steps: [
      <>Sur babelio.com, ouvre ton <strong>profil → Paramètres</strong>.</>,
      <>À droite : <strong>Exporter ma bibliothèque</strong> (tes livres lus et à lire).</>,
      <>Pour ta wishlist, il y a un second export dans <strong>Mes livres</strong>. Tu peux importer les deux fichiers l’un après l’autre.</>,
    ],
  },
}

// Les livres qu'un import n'a pas retrouvés : la liste reste ici tant qu'ils ne sont pas
// dans ta bibliothèque. Ils disparaissent tout seuls quand tu les ajoutes.
function MissingList({ uid, missing }: { uid: string; missing: MissingBook[] }) {
  if (missing.length === 0) return null
  return (
    <section className="card">
      <h2>Livres à retrouver ({missing.length})</h2>
      <p className="muted small">
        L’import n’a pas réussi à les retrouver. Touche un titre pour le chercher toi-même : une fois ajouté
        à ta bibliothèque, il disparaît de cette liste.
      </p>
      <ul className="import-missing">
        {missing.map((r) => (
          <li key={`${r.title}|${r.authors[0] ?? ''}`}>
            <Link to={`/recherche?q=${encodeURIComponent(`${r.title} ${r.authors[0] ?? ''}`)}`}>{r.title}</Link>
            <span className="muted small"> · {r.authors.join(', ')} · {STATUS_LABELS[r.status]}</span>
            <button className="import-missing-drop" aria-label={`Retirer ${r.title} de la liste`} title="Retirer de la liste"
              onClick={() => removeMissing(uid, [r])}>✕</button>
          </li>
        ))}
      </ul>
      {missing.length > 1 && (
        <button className="link-button" onClick={() => confirm('Vider la liste des livres à retrouver ?') && removeMissing(uid, missing)}>
          Vider la liste
        </button>
      )}
    </section>
  )
}

// Importer sa bibliothèque Goodreads ou Babelio : choisir le fichier, voir ce qu'il contient,
// puis lancer l'import (les livres sont retrouvés un par un, ça prend une minute ou deux).
export default function ImportPage() {
  const me = useCurrentUser()
  const { entries } = useUserEntries(me.uid)
  const [source, setSource] = useState<Source>('goodreads')
  const [file, setFile] = useState<ParsedFile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [withToRead, setWithToRead] = useState(true)
  const [progress, setProgress] = useState<ImportProgress | null>(null)
  const [finished, setFinished] = useState(false)
  const libraryKeys = useMemo(() => new Set(entries.map(keyOf)), [entries])
  const { missing, found } = useMissing(me.uid, libraryKeys)

  // Les livres ajoutés depuis sont retirés de la liste
  const foundKey = found.map((b) => b.title).join('|')
  const dropFound = useEffectEvent(() => removeMissing(me.uid, found).catch(() => {}))
  useEffect(() => {
    if (foundKey) dropFound()
  }, [foundKey])

  async function pick(f: File | undefined) {
    setError(null)
    setFile(null)
    if (!f) return
    const parsed = parseExport(decodeFile(await f.arrayBuffer()))
    if (!parsed || parsed.rows.length === 0) {
      setError('Ce fichier ne ressemble pas à un export Goodreads ou Babelio. Vérifie que c’est bien le fichier .csv téléchargé.')
      return
    }
    setSource(parsed.source)
    setFile(parsed)
  }

  const rows = file ? file.rows.filter((r) => withToRead || r.status !== 'to_read') : []

  async function start() {
    if (!file) return
    setFinished(false)
    const result = await importRows(me.uid, rows, entries, setProgress)
    await saveMissing(me.uid, result.notFound).catch((e) => console.error('Liste des introuvables non enregistrée :', e))
    setFinished(true)
    if (result.added > 0) {
      celebrate({ title: `${result.added} livres importés !`, subtitle: 'Ta bibliothèque t’attend', art: <span className="goal-trophy">📚</span>, falling: 'leaf' })
    }
  }

  // ---- Pendant et après l'import ----
  if (progress) {
    const percent = Math.round((progress.done / Math.max(1, progress.total)) * 100)
    return (
      <>
        <Link to="/profil" className="back">← Profil</Link>
        <h1>{finished ? 'Import terminé' : 'Import en cours…'}</h1>
        <section className="card import-progress">
          <div className="import-bar"><i style={{ width: `${percent}%` }} /></div>
          <p><strong>{progress.done} / {progress.total}</strong> livres traités · {progress.added} ajoutés</p>
          {!finished && progress.current && <p className="muted small">Je cherche « {progress.current} »…</p>}
          {!finished && <p className="muted small">Reste sur cette page jusqu’à la fin (une à deux minutes pour 200 livres).</p>}
          {finished && (
            <>
              {progress.duplicates > 0 && <p className="small">{progress.duplicates} livre{progress.duplicates > 1 ? 's étaient' : ' était'} déjà dans ta bibliothèque : je n’y ai pas touché.</p>}
              <div className="row-buttons left">
                <Link className="btn btn-primary" to="/bibliotheque">Voir ma bibliothèque</Link>
                <Link className="btn" to="/profil">Mon étagère</Link>
              </div>
            </>
          )}
        </section>
        {finished && progress.notFound.length > 0 && (
          <p className="muted small">
            {progress.notFound.length} livre{progress.notFound.length > 1 ? 's' : ''} introuvable{progress.notFound.length > 1 ? 's' : ''} :
            ils sont gardés ci-dessous, et tu retrouveras cette liste dans ⚙️ → Importer mes livres.
          </p>
        )}
        {finished && <MissingList uid={me.uid} missing={missing} />}
      </>
    )
  }

  // ---- Avant : choisir le fichier ----
  const count = (s: (typeof STATUSES)[number]) => rows.filter((r) => r.status === s).length
  const how = HOW_TO[source]
  return (
    <>
      <Link to="/profil" className="back">← Profil</Link>
      <h1>Importer mes livres</h1>
      <p className="muted">Tu as déjà une bibliothèque ailleurs&nbsp;? Récupère tes livres, tes notes et tes critiques en une fois.</p>

      <MissingList uid={me.uid} missing={missing} />

      <div className="segmented import-source">
        {(Object.keys(HOW_TO) as Source[]).map((s) => (
          <button key={s} className={source === s ? 'active' : ''} onClick={() => setSource(s)}>{HOW_TO[s].name}</button>
        ))}
      </div>

      <section className="card">
        <h2>1. Exporte ta bibliothèque {how.name}</h2>
        <ol className="import-steps">{how.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
        <a className="link-button" href={how.link} target="_blank" rel="noreferrer">Ouvrir la page d’export {how.name} ↗</a>
      </section>

      <section className="card">
        <h2>2. Choisis le fichier</h2>
        <label className="btn full import-file">
          📄 {file ? 'Choisir un autre fichier' : 'Choisir le fichier .csv'}
          <input type="file" accept=".csv,text/csv,text/plain" onChange={(e) => pick(e.target.files?.[0])} hidden />
        </label>
        {error && <p className="error small">{error}</p>}

        {file && (
          <div className="import-summary">
            <p><strong>{plural(file.rows.length, 'livre')}</strong> trouvé{file.rows.length > 1 ? 's' : ''} dans ton export {HOW_TO[file.source].name}&nbsp;:</p>
            <ul>
              {STATUSES.map((s) => count(s) > 0 && <li key={s}>{count(s)} « {STATUS_LABELS[s]} »</li>)}
              {rows.some((r) => r.rating) && <li>{plural(rows.filter((r) => r.rating).length, 'note')}</li>}
              {rows.some((r) => r.review) && <li>{plural(rows.filter((r) => r.review).length, 'critique')}</li>}
              {rows.some((r) => r.tags.length) && <li>tes étagères {HOW_TO[file.source].name} deviennent des collections</li>}
            </ul>
            {file.rows.some((r) => r.status === 'to_read') && (
              <label className="checkbox">
                <input type="checkbox" checked={withToRead} onChange={(e) => setWithToRead(e.target.checked)} />
                Importer aussi ma pile « À lire »
              </label>
            )}
            {file.source === 'babelio' && (
              <p className="muted small">Babelio n’exporte pas les dates de lecture : tes livres lus iront sur l’étage « Sans date » de ta bibliothèque.</p>
            )}
            <p className="muted small">
              Les livres importés ne s’affichent pas dans le fil de tes amies, et rapportent {EARN.importedRead} marque-pages
              chacun (au lieu de {EARN.bookRead} pour un livre lu ici).
            </p>
          </div>
        )}
      </section>

      <button className="btn btn-primary full" disabled={!file || rows.length === 0} onClick={start}>
        Importer {rows.length > 0 ? plural(rows.length, 'livre') : ''}
      </button>
    </>
  )
}
