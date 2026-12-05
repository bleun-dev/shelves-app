import { useEffect, useState } from 'react'

// Renvoie `value`, mais seulement quand elle n'a pas changé depuis `delayMs`.
// Tant que l'utilisateur tape, le minuteur est relancé à chaque lettre.
export function useDebounce<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer) // annulé si value change avant la fin
  }, [value, delayMs])

  return debounced
}
