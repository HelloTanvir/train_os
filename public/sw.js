/**
 * Opens Ledger when there is no signal, and shows the end of rest on a locked phone.
 *
 * It only reads what is on the phone. src/lib/offline/copies.ts decides what is kept there and
 * when it is thrown away; this hands it back when the network does not answer. Everything else,
 * server actions included, goes to the network untouched.
 */

/** A gym's signal often hangs rather than failing, and the browser would wait a minute for it. */
const PATIENCE_MS = 4000

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') event.respondWith(openPage(request, url))
  else if (url.pathname.startsWith('/_next/static/')) event.respondWith(openAsset(request))
  else if (url.pathname.startsWith('/demonstrations/')) event.respondWith(openDrawing(request))
})

/** Sent by the server when rest ends and Ledger is not on screen: src/lib/session/rest-push.ts. */
self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('Rest is up', {
      body: 'Go when you are ready.',
      icon: '/icon-192.png',
      // One at a time, and each one sounds.
      tag: 'rest',
      renotify: true,
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(returnToLedger())
})

/** Focuses the open session rather than loading it again, which would end its timer. */
async function returnToLedger() {
  const [open] = await self.clients.matchAll({ type: 'window' })
  if (open) await open.focus()
  else await self.clients.openWindow('/today')
}

/** ignoreSearch because hosts add a deployment id to script addresses. */
const kept = (path) => caches.match(path, { ignoreSearch: true, ignoreVary: true })

async function openAsset(request) {
  return (await kept(request.url)) ?? fetch(request)
}

/** The version in a drawing's address counts, so a corrected one is never hidden by the old copy. */
async function openDrawing(request) {
  return (await caches.match(request.url, { ignoreVary: true })) ?? fetch(request)
}

async function openPage(request, url) {
  // The home page is nothing but a redirect to Today, so there is no need to wait for it.
  if (url.pathname === '/' && (await kept('/today'))) return Response.redirect('/today')

  const copy = await kept(url.pathname)
  const network = fetch(request).catch(() => copy ?? needsSignal())
  if (!copy) return network

  let timer
  const impatient = new Promise((resolve) => {
    timer = setTimeout(() => resolve(copy), PATIENCE_MS)
  })
  return Promise.race([network, impatient]).finally(() => clearTimeout(timer))
}

/** For a screen that is not kept. Links straight back to the workout when there is one open. */
async function needsSignal() {
  const paths = []
  for (const name of await caches.keys()) {
    const cache = await caches.open(name)
    for (const { url } of await cache.keys()) {
      const { pathname, search } = new URL(url)
      paths.push(pathname + search)
    }
  }
  // One with a query is only planned: it has not been started, or Today knows that it has.
  const session = paths.find((path) => path.startsWith('/session/') && !path.includes('?'))
  const link = session
    ? `<a href="${session}">Back to your session</a>`
    : paths.includes('/today')
      ? '<a href="/today">Back to Today</a>'
      : '<a href="">Try again</a>'

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>No signal · Ledger</title>
    <style>
      body { margin: 0; padding: 48px 20px; background: #14110f; color: #f2ece2; font: 15px/1.55 system-ui, sans-serif; }
      main { max-width: 420px; margin: 0 auto; }
      h1 { font-size: 22px; margin: 0 0 8px; }
      a { display: block; margin-top: 24px; padding: 14px; border: 1px solid currentColor; border-radius: 8px; color: inherit; font-weight: 700; text-align: center; text-decoration: none; }
    </style>
  </head>
  <body>
    <main>
      <h1>This screen needs signal</h1>
      <p>Ledger could not reach the network. Sets you have logged are still on this phone.</p>
      ${link}
    </main>
  </body>
</html>`
  return new Response(html, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}
