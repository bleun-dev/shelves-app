import { createStore, useStore } from './store'

type Toast = { id: number; text: string; action?: { label: string; run: () => void } }

const toastStore = createStore<Toast | null>(null)
let nextId = 1
let timer: ReturnType<typeof setTimeout> | undefined

// Affiche un message en bas de l'écran pendant 5 secondes, avec un bouton facultatif
// (« Annuler »). Un nouveau message remplace le précédent.
export function showToast(text: string, action?: Toast['action'], durationMs = 5000) {
  clearTimeout(timer)
  const id = nextId++
  toastStore.set({ id, text, action })
  timer = setTimeout(() => {
    if (toastStore.get()?.id === id) toastStore.set(null)
  }, durationMs)
}

export function Toaster() {
  const toast = useStore(toastStore)
  if (!toast) return null
  return (
    <div className="toast" role="status" key={toast.id}>
      <span>{toast.text}</span>
      {toast.action && (
        <button
          className="toast-action"
          onClick={() => {
            toast.action?.run()
            toastStore.set(null)
          }}
        >
          {toast.action.label}
        </button>
      )}
    </div>
  )
}
