import { useEffect, useState } from 'react'

// Thème de l'app : clair (roses du logo), sombre (brun cosy) ou auto (suit le téléphone).
// Le choix est gardé sur l'appareil : on peut être en sombre sur son téléphone et en clair sur l'ordi.
export type ThemeChoice = 'auto' | 'light' | 'dark'

const KEY = 'blossom-theme'
const BAR_COLORS = { light: '#fbf0f2', dark: '#2a221d' }
const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)')

export function storedTheme(): ThemeChoice {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'auto'
  } catch {
    return 'auto'
  }
}

function apply(choice: ThemeChoice) {
  const resolved = choice === 'auto' ? (darkQuery().matches ? 'dark' : 'light') : choice
  document.documentElement.dataset.theme = resolved
  // La barre d'état du téléphone prend la couleur du fond
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLORS[resolved])
}

// À appeler une fois au démarrage : applique le thème et suit le téléphone en mode auto
export function initTheme() {
  apply(storedTheme())
  darkQuery().addEventListener('change', () => {
    if (storedTheme() === 'auto') apply('auto')
  })
}

export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const [choice, setChoice] = useState<ThemeChoice>(storedTheme)
  useEffect(() => apply(choice), [choice])
  const change = (next: ThemeChoice) => {
    try {
      if (next === 'auto') localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, next)
    } catch { /* stockage indisponible : le choix vaut pour cette visite */ }
    setChoice(next)
  }
  return [choice, change]
}
