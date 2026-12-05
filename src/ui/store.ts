import { useSyncExternalStore } from 'react'

// Un tout petit « store » global : une valeur + des abonnés.
// Sert aux messages (toasts) et aux célébrations, qu'on déclenche depuis n'importe où
// (une fonction, pas seulement un composant) et qu'on affiche à un seul endroit (Layout).
export function createStore<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set(next: T) {
      value = next
      listeners.forEach((l) => l())
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export function useStore<T>(store: ReturnType<typeof createStore<T>>): T {
  return useSyncExternalStore(store.subscribe, store.get)
}
