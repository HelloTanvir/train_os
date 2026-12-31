/**
 * The pages kept on the phone so Ledger opens with no signal: Today, and the session in progress or
 * the one that comes next.
 *
 * public/sw.js serves them when the network does not answer. They are the server's own HTML, so
 * they hold the user's name, email and training. Nothing else is kept, and reaching the sign-in
 * page deletes them.
 */
const PAGES = 'ledger-pages'
const ASSETS = 'ledger-assets'

/** Written into a page as it is saved, which is how the page knows it came from the phone. */
const COPY_ATTRIBUTE = 'data-offline-copy'

/**
 * One change at a time. Opening a session straight after Today would otherwise leave two saves
 * running, and the older one finishing last would delete the newer one's session.
 */
let changes: Promise<void> = Promise.resolve()

function queued(work: () => Promise<void>): Promise<void> {
  // A phone that will not store pages, or loses signal while saving, still has a working app.
  changes = changes.then(work).catch(() => undefined)
  return changes
}

/** Saves these pages and what they need to run, and drops every other copy. */
export function keepPages(paths: readonly string[]): Promise<void> {
  if (!('caches' in globalThis)) return Promise.resolve()

  return queued(async () => {
    const pages = new Map<string, string>()
    for (const path of paths) {
      const response = await fetch(path)
      if (response.redirected) {
        if (new URL(response.url).pathname === '/sign-in') return deleteAll()
        // The session was finished somewhere else.
        continue
      }
      // Something is wrong at the other end, so what is already saved is the better copy.
      if (!response.ok) return
      pages.set(path, await response.text())
    }

    // Everything the pages need goes in before the pages do, and nothing old is removed until
    // both are there: losing signal part way through leaves the previous copies working.
    const assets = new Set([...pages.values()].flatMap(assetPaths))
    const assetCache = await caches.open(ASSETS)
    await Promise.all(
      [...assets].map(async (path) => {
        if (await assetCache.match(path)) return
        const response = await fetch(path)
        if (response.ok) await assetCache.put(path, response)
      }),
    )

    const pageCache = await caches.open(PAGES)
    for (const [path, html] of pages) {
      const marked = html.replace('<html ', `<html ${COPY_ATTRIBUTE}="" `)
      await pageCache.put(
        path,
        new Response(marked, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      )
    }

    await prune(pageCache, new Set(pages.keys()))
    await prune(assetCache, assets)
  })
}

export function forgetPages(): Promise<void> {
  if (!('caches' in globalThis)) return Promise.resolve()
  return queued(deleteAll)
}

/**
 * Forgets one page now, not after a save under way: with no signal, that save may never end.
 * Only the page goes; the next save drops its scripts.
 */
export async function forgetPage(path: string): Promise<void> {
  if (!('caches' in globalThis)) return
  await caches
    .open(PAGES)
    .then((cache) => cache.delete(path, { ignoreSearch: true }))
    .catch(() => undefined)
}

/** Whether this page would open with no signal. */
export async function isKept(path: string): Promise<boolean> {
  if (!('caches' in globalThis)) return false
  return Boolean(await caches.match(path, { ignoreSearch: true }).catch(() => undefined))
}

async function deleteAll(): Promise<void> {
  await Promise.all([caches.delete(PAGES), caches.delete(ASSETS)])
}

async function prune(cache: Cache, wanted: ReadonlySet<string>): Promise<void> {
  for (const request of await cache.keys()) {
    const { pathname, search } = new URL(request.url)
    if (!wanted.has(pathname + search)) await cache.delete(request)
  }
}

/**
 * Scripts, styles, fonts and exercise drawings named anywhere in a page. Next lists some as tags
 * and the rest inside its own data, where the `/_next/` in front may be missing.
 */
function assetPaths(html: string): string[] {
  const names = html.matchAll(/\bstatic\/[\w./~-]+\.(?:js|css|woff2)\b/g)
  const drawings = html.matchAll(/\/demonstrations\/[\w-]+\.svg\?v=\w+/g)
  return [
    ...new Set([
      ...[...names].map(([name]) => `/_next/${name}`),
      ...[...drawings].map(([path]) => path),
    ]),
  ]
}

/** Whether what is on screen is a saved copy the server has not refreshed yet. */
export function isOfflineCopy(): boolean {
  return document.documentElement.hasAttribute(COPY_ATTRIBUTE)
}

const listeners = new Set<() => void>()

export function onCopyRefreshed(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function markRefreshed(): void {
  document.documentElement.removeAttribute(COPY_ATTRIBUTE)
  for (const listener of listeners) listener()
}
