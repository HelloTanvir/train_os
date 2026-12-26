import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { supabaseFetch } from './supabase-fetch'

const env = vi.hoisted(() => ({ internal: undefined as string | undefined }))
vi.mock('@/lib/env/client', () => ({
  clientEnv: () => ({ NEXT_PUBLIC_SUPABASE_URL: 'https://ledger.example.ts.net:8443' }),
}))
vi.mock('@/lib/env/server', () => ({
  serverEnv: () => ({ SUPABASE_INTERNAL_URL: env.internal }),
}))

describe('reaching Supabase from the server', () => {
  const sent = vi.fn(async (..._args: Parameters<typeof fetch>) => new Response())
  beforeEach(() => vi.stubGlobal('fetch', sent))
  afterEach(() => {
    vi.unstubAllGlobals()
    sent.mockClear()
  })
  const urlSent = () => String(sent.mock.calls[0]?.[0])

  it('uses the public address when there is no internal one', async () => {
    env.internal = undefined
    await supabaseFetch('https://ledger.example.ts.net:8443/auth/v1/user')
    expect(urlSent()).toBe('https://ledger.example.ts.net:8443/auth/v1/user')
  })

  it('goes to the internal address, keeping the path, query and request', async () => {
    env.internal = 'http://api-gw:8000'
    const init = { method: 'POST', body: '{}' }
    await supabaseFetch('https://ledger.example.ts.net:8443/auth/v1/token?grant_type=pkce', init)
    expect(urlSent()).toBe('http://api-gw:8000/auth/v1/token?grant_type=pkce')
    expect(sent.mock.calls[0]?.[1]).toBe(init)
  })

  it('leaves any other host alone', async () => {
    env.internal = 'http://api-gw:8000'
    await supabaseFetch('https://ledger.example.ts.net.evil.example/auth/v1/user')
    expect(urlSent()).toBe('https://ledger.example.ts.net.evil.example/auth/v1/user')
  })
})
