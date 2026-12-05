// Petits outils réseau partagés par toutes les sources.

// Wikipédia et Open Library demandent qu'un programme se présente (User-Agent).
// ASCII pur : certains serveurs plantent (erreur 500) sur un en-tête avec des accents.
export const USER_AGENT = `Blossom-nightly/1.0 (${(process.env.CONTACT ?? 'student project, nightly job').replace(/[^\x20-\x7e]/g, '')})`

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// GET ou POST qui renvoie du JSON, avec une seconde tentative en cas d'erreur réseau ou de
// limite atteinte (429), après une pause.
export async function fetchJson<T>(url: string, init: RequestInit = {}, attempt = 1): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...(init.headers ?? {}) },
  }).catch((error) => {
    if (attempt < 2) return null
    throw error
  })
  if (!response || response.status === 429 || response.status >= 500) {
    if (attempt < 2) {
      await sleep(3000)
      return fetchJson<T>(url, init, attempt + 1)
    }
    throw new Error(`${url.split('?')[0]} a répondu ${response?.status ?? 'rien'}${await details(response)}`)
  }
  if (!response.ok) throw new Error(`${url.split('?')[0]} a répondu ${response.status}${await details(response)}`)
  return response.json() as Promise<T>
}

// Le début de la réponse d'erreur : souvent le vrai message (« query too complex »…)
async function details(response: Response | null) {
  if (!response) return ''
  const text = await response.text().catch(() => '')
  return text ? ` : ${text.replace(/\s+/g, ' ').slice(0, 300)}` : ''
}

export function today(): string {
  return new Date().toISOString().slice(0, 10) // « 2026-11-25 »
}
