// Service worker : un petit script que le navigateur garde en arrière-plan.
// Il intercepte les requêtes de l'app pour qu'elle s'ouvre vite, même avec un mauvais réseau.
// Les données (Firebase, Open Library) ne passent PAS par ici : elles restent toujours à jour.

const CACHE = 'blossom-v4'

self.addEventListener('install', (event) => {
  // Met en cache la page d'accueil dès l'installation
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(['/', '/manifest.webmanifest'])))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  // Supprime les anciens caches quand on change la version ci-dessus
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  // On ne touche qu'aux fichiers de l'app elle-même
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/__/')) {
    return
  }

  // Pages (ex. /livre/OL45804W) : réseau d'abord, et la dernière version en cache si hors ligne.
  // Toutes les pages renvoient le même index.html, donc on le met en cache sous "/".
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put('/', copy))
          return response
        })
        .catch(() => caches.match('/')),
    )
    return
  }

  // JS, CSS et icônes : leur nom contient un hash qui change à chaque build,
  // donc une version en cache est toujours bonne → cache d'abord.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy))
            return response
          }),
      ),
    )
  }
})
