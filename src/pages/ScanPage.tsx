import { useEffect, useEffectEvent, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode'
import PageHeader from '../components/PageHeader'
import { bookProvider } from '../books'
import { findGoogleByIsbn } from '../books/googleBooks'

type ScanState = 'starting' | 'scanning' | 'looking' | 'notFound' | 'cameraError'

const VIEW_ID = 'scanner-view'

// Un ISBN-13 (le code-barres au dos du livre) commence toujours par 978 ou 979.
// Ça permet d'ignorer les autres codes-barres (prix, magasin…).
function isIsbn(code: string) {
  return /^97[89]\d{10}$/.test(code)
}

export default function ScanPage() {
  const navigate = useNavigate()
  const [state, setState] = useState<ScanState>('starting')
  const [isbn, setIsbn] = useState('')

  async function lookup(code: string) {
    setState('looking')
    try {
      // Open Library d'abord ; sinon Google Books (souvent plus complet pour les livres récents)
      const book =
        (await bookProvider.findByIsbn(code).catch(() => null)) ??
        (await findGoogleByIsbn(code))
      if (book) navigate(`/livre/${book.workId}`, { state: { book }, replace: true })
      else setState('notFound')
    } catch {
      setState('notFound')
    }
  }
  const onDetected = useEffectEvent(lookup)

  useEffect(() => {
    let scanner: Html5Qrcode | null = null
    let stopped = false
    let handled = false

    // setTimeout : en développement, React monte/démonte/remonte les composants une fois
    // (StrictMode). Le délai évite d'allumer la caméra deux fois.
    const timer = setTimeout(async () => {
      try {
        scanner = new Html5Qrcode(VIEW_ID, {
          formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13],
          verbose: false,
        })
        await scanner.start(
          { facingMode: 'environment' }, // caméra arrière
          { fps: 10, qrbox: { width: 260, height: 140 } },
          (code) => {
            if (handled || !isIsbn(code)) return
            handled = true
            scanner?.stop().catch(() => {})
            onDetected(code)
          },
          () => {}, // appelé à chaque image sans code-barres : on ignore
        )
        if (stopped) await scanner.stop()
        else setState('scanning')
      } catch (error) {
        console.error(error)
        if (!stopped) setState('cameraError')
      }
    }, 0)

    return () => {
      stopped = true
      clearTimeout(timer)
      if (scanner?.isScanning) scanner.stop().catch(() => {})
    }
  }, [])

  return (
    <>
      <button className="back" onClick={() => navigate(-1)}>← Retour</button>
      <PageHeader title="Scanner un livre" subtitle="Vise le code-barres au dos du livre" />

      <div id={VIEW_ID} className="scanner-view" />

      {state === 'starting' && <p className="hint">Ouverture de la caméra…</p>}
      {state === 'looking' && <p className="hint">Recherche du livre…</p>}
      {state === 'cameraError' && (
        <p className="hint">Caméra indisponible. Autorise l'accès à la caméra, ou tape l'ISBN ci-dessous.</p>
      )}
      {state === 'notFound' && (
        <p className="hint">Livre introuvable (Open Library et Google Books). Essaie la recherche par titre.</p>
      )}

      <form
        className="comment-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (isbn.trim()) lookup(isbn)
        }}
      >
        <input
          inputMode="numeric"
          placeholder="Ou tape l'ISBN (978…)"
          value={isbn}
          onChange={(e) => setIsbn(e.target.value)}
        />
        <button className="btn btn-primary" type="submit" disabled={!isbn.trim()}>Chercher</button>
      </form>
    </>
  )
}
