/* Zona Gol service worker.
 *
 * - App shell: every built file (/assets/*) is precached on install, so any
 *   page opens offline, even one never visited. The build replaces
 *   __BUILD_ID__ and __PRECACHE__ (vite.config.ts, plugin pwaPrecache); a new
 *   deploy changes this file, so the browser installs the new version.
 * - Page navigations: network-first; offline → cached shell, else /offline.html.
 * - Public data (leagues, tournaments, teams) is network-first with an
 *   offline fallback to the last copy, ONLY for anonymous requests (no
 *   Authorization header) to an allowlist of public GET endpoints. Anything
 *   sent with a session, and every other /api/* path, is never cached: those
 *   responses can carry private, per-user data.
 * - Images, fonts and icons: stale-while-revalidate.
 */
const BUILD_ID = '__BUILD_ID__'
const PRECACHE = /* __PRECACHE__ */ []

const SHELL_CACHE = `zg-shell-${BUILD_ID}`
const DATA_CACHE = 'zg-public-data-v1'
const MEDIA_CACHE = 'zg-media-v1'
const KEEP = [SHELL_CACHE, DATA_CACHE, MEDIA_CACHE]
const MAX_DATA_ENTRIES = 300
const SAVED_AT = 'X-Zona-Saved-At'

const SHELL = ['/', '/offline.html', '/manifest.json', '/icons/icon-192x192.png', '/icons/icon-512x512.png', '/brand/zona-gol-simbolo.svg', '/brand/zona-gol-logo.svg']

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
/** Public read endpoints the public pages use (backend serves them without a session). */
const PUBLIC_DATA = [
  new RegExp('^/api/v1/leagues$'),
  new RegExp(`^/api/v1/leagues/slug/[^/]+$`),
  new RegExp(`^/api/v1/leagues/${UUID}(/(tournaments|sponsors))?$`),
  new RegExp('^/api/v1/teams$'),
  new RegExp(`^/api/v1/teams/${UUID}(/(players|stats|matches|player-stats|coaching-staff))?$`),
  new RegExp(`^/api/v1/tournaments/${UUID}(/(standings|matches|top-scorers|discipline))?$`),
]

function isPublicData(request, url) {
  return !request.headers.has('Authorization') && PUBLIC_DATA.some((re) => re.test(url.pathname))
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((c) => c.addAll([...SHELL, ...PRECACHE]))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) {
    if (isPublicData(request, url)) event.respondWith(publicData(request))
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(SHELL_CACHE).then((c) => c.put('/', copy))
          }
          return res
        })
        .catch(async () => (await caches.match('/', { ignoreVary: true })) || (await caches.match('/offline.html', { ignoreVary: true }))),
    )
    return
  }

  if (url.origin !== self.location.origin) return

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      // ignoreVary: module imports carry an Origin header the precache request
      // did not, and servers answer with Vary: Origin; hashed files never vary.
      caches.match(request, { ignoreVary: true }).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone()
              caches.open(SHELL_CACHE).then((c) => c.put(request, copy))
            }
            return res
          }),
      ),
    )
    return
  }

  if (/\.(png|jpe?g|webp|svg|ico|woff2?)$/.test(url.pathname) || url.pathname.startsWith('/media/')) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (c) => {
        const hit = await c.match(request)
        const fresh = fetch(request)
          .then((res) => {
            if (res.ok) c.put(request, res.clone())
            return res
          })
          .catch(() => hit)
        return hit || fresh
      }),
    )
  }
})

/** Network first; keeps the last good copy, stamped with when it was saved. */
async function publicData(request) {
  const cache = await caches.open(DATA_CACHE)
  try {
    const res = await fetch(request)
    if (res.ok) {
      const headers = new Headers(res.headers)
      headers.set(SAVED_AT, new Date().toISOString())
      const body = await res.clone().arrayBuffer()
      await cache.put(request, new Response(body, { status: res.status, statusText: res.statusText, headers }))
      void trim(cache)
    }
    return res
  } catch (err) {
    const hit = await cache.match(request, { ignoreVary: true })
    if (hit) return hit
    throw err
  }
}

async function trim(cache) {
  const keys = await cache.keys()
  for (const key of keys.slice(0, Math.max(0, keys.length - MAX_DATA_ENTRIES))) await cache.delete(key)
}
