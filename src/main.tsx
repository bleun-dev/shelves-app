import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
// Polices embarquées dans l'app (marchent hors ligne) :
// Fraunces, une serif douce pour les titres ; Nunito, ronde et lisible, pour le texte
import '@fontsource/fraunces/600.css'
import '@fontsource/fraunces/600-italic.css'
import '@fontsource/nunito/400.css'
import '@fontsource/nunito/600.css'
import '@fontsource/nunito/700.css'
import './index.css'
import { QueryClientProvider } from '@tanstack/react-query'
import App from './App.tsx'
import { queryClient } from './queryClient'
import { AuthProvider } from './auth/AuthContext'
import AuthGate from './auth/AuthGate'
import { initTheme } from './ui/theme'

initTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <AuthGate>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AuthGate>
    </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)

// Le service worker n'est activé qu'en production (npm run build) :
// en développement, un cache gênerait le rechargement instantané de Vite.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(console.error)
  })
}
