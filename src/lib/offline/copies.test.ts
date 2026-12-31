// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetPages, keepPages } from './copies'

/** The parts of the Cache API copies.ts uses, which happy-dom does not have. */
class FakeCache {
  entries = new Map<string, Response>()
  match = async (path: string) => this.entries.get(path)?.clone()
  put = async (path: string, response: Response) => void this.entries.set(path, response)
  keys = async () => [...this.entries.keys()].map((path) => ({ url: `https://ledger.test${path}` }))
  delete = async (request: { url: string }) => {
    const { pathname, search } = new URL(request.url)
    return this.entries.delete(pathname + search)
  }
}

let stores: Map<string, FakeCache>
const kept = (name: string) => [...(stores.get(name)?.entries.keys() ?? [])].sort()

/** What the server answers, by path. A path that is not listed fails like a dropped connection. */
let server: Record<string, { body?: string; status?: number; redirectedTo?: string }>
const page = (script: string) => ({
  body: `<!doctype html><html lang="en"><script src="/_next/static/chunks/shared.js?dpl=1"></script><script>push("static/chunks/${script}.js")</script></html>`,
})

const TODAY = '/today'
const SESSION = '/session/s1'

beforeEach(async () => {
  stores = new Map()
  vi.stubGlobal('caches', {
    open: async (name: string) => {
      const cache = stores.get(name) ?? new FakeCache()
      stores.set(name, cache)
      return cache
    },
    delete: async (name: string) => stores.delete(name),
  })
  server = {
    [TODAY]: page('today'),
    [SESSION]: page('session'),
    '/_next/static/chunks/shared.js': {},
    '/_next/static/chunks/today.js': {},
    '/_next/static/chunks/session.js': {},
  }
  vi.stubGlobal('fetch', async (path: string) => {
    const answer = server[path]
    if (!answer) throw new TypeError('Failed to fetch')
    const response = new Response(answer.body ?? '', { status: answer.status ?? 200 })
    Object.defineProperties(response, {
      redirected: { value: Boolean(answer.redirectedTo) },
      url: { value: `https://ledger.test${answer.redirectedTo ?? path}` },
    })
    return response
  })
  return () => vi.unstubAllGlobals()
})

describe('keeping pages on the phone', () => {
  it('saves each page, marked as a copy, with every script it names', async () => {
    await keepPages([TODAY, SESSION])

    expect(kept('ledger-pages')).toEqual([SESSION, TODAY])
    expect(kept('ledger-assets')).toEqual([
      '/_next/static/chunks/session.js',
      '/_next/static/chunks/shared.js',
      '/_next/static/chunks/today.js',
    ])
    const saved = await stores.get('ledger-pages')?.match(TODAY)
    expect(await saved?.text()).toContain('<html data-offline-copy="" lang="en">')
  })

  it('saves the exercise drawings a session names, and replaces one that was corrected', async () => {
    const drawing = (version: string) => `/demonstrations/leg-press.svg?v=${version}`
    const showing = (version: string) => ({
      body: `<html lang="en">{\\"url\\":\\"${drawing(version)}\\"}`,
    })
    server[drawing('aa11')] = {}
    server[drawing('bb22')] = {}

    server[SESSION] = showing('aa11')
    await keepPages([SESSION])
    expect(kept('ledger-assets')).toEqual([drawing('aa11')])

    server[SESSION] = showing('bb22')
    await keepPages([SESSION])
    expect(kept('ledger-assets')).toEqual([drawing('bb22')])
  })

  it('drops a finished session and the scripts only it needed', async () => {
    await keepPages([TODAY, SESSION])
    await keepPages([TODAY])

    expect(kept('ledger-pages')).toEqual([TODAY])
    expect(kept('ledger-assets')).not.toContain('/_next/static/chunks/session.js')
  })

  it('keeps a planned session under its full address until it is started', async () => {
    const planned = `${SESSION}?day=d1&week=1`
    server[planned] = page('session')
    await keepPages([TODAY, planned])
    expect(kept('ledger-pages')).toEqual([planned, TODAY])

    await keepPages([TODAY, SESSION])
    expect(kept('ledger-pages')).toEqual([SESSION, TODAY])
  })

  it('does not save the page a finished session redirects to', async () => {
    server[SESSION] = { ...page('today'), redirectedTo: TODAY }
    await keepPages([TODAY, SESSION])
    expect(kept('ledger-pages')).toEqual([TODAY])
  })

  it.each([
    ['a page does not arrive', () => delete server[SESSION]],
    ['a page is an error', () => (server[SESSION] = { status: 500 })],
    [
      'a script of a new version does not arrive',
      () => {
        server[TODAY] = page('today-v2')
        server[SESSION] = page('session-v2')
      },
    ],
  ])('leaves the previous copies whole when %s', async (_name, breakIt) => {
    await keepPages([TODAY, SESSION])
    const before = [kept('ledger-pages'), kept('ledger-assets')]
    breakIt()

    await keepPages([TODAY, SESSION])
    expect([kept('ledger-pages'), kept('ledger-assets')]).toEqual(before)
    const saved = await stores.get('ledger-pages')?.match(SESSION)
    expect(await saved?.text()).toContain('chunks/session.js')
  })

  it('runs overlapping saves in order, so an older one cannot delete a new session', async () => {
    await Promise.all([keepPages([TODAY]), keepPages([TODAY, SESSION])])
    expect(kept('ledger-pages')).toEqual([SESSION, TODAY])
  })
})

describe('forgetting them', () => {
  it('deletes everything, including a save still running', async () => {
    await Promise.all([keepPages([TODAY, SESSION]), forgetPages()])
    expect(stores.size).toBe(0)
  })

  it('happens as soon as the server says the login is gone', async () => {
    await keepPages([TODAY, SESSION])
    server[TODAY] = { redirectedTo: '/sign-in' }
    await keepPages([TODAY])
    expect(stores.size).toBe(0)
  })

  it('is harmless where the browser has no cache storage', async () => {
    vi.unstubAllGlobals()
    expect('caches' in globalThis).toBe(false)
    await keepPages([TODAY])
    await forgetPages()
  })
})
