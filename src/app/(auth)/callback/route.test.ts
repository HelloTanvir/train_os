import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSupabaseWriterClient } from '@/lib/auth/supabase-server'
import { provisionUser } from '@/lib/db/users'
import { GET } from './route'

vi.mock('@/lib/auth/supabase-server', () => ({ createSupabaseWriterClient: vi.fn() }))
vi.mock('@/lib/db/users', () => ({ provisionUser: vi.fn() }))
vi.mock('@/lib/env/server', () => ({ serverEnv: () => ({ SUPER_ADMIN_EMAIL: 'o@example.com' }) }))
vi.mock('@/lib/env/client', () => ({
  clientEnv: () => ({ NEXT_PUBLIC_SITE_URL: 'https://ledger.example.com' }),
}))

/** What the route sees behind a reverse proxy: its own listening address, not the public one. */
const visit = async (search: string) => {
  const response = await GET(new NextRequest(`https://localhost:3000/callback${search}`))
  return response.headers.get('location')
}

describe('the OAuth callback behind a reverse proxy', () => {
  beforeEach(() => {
    vi.mocked(createSupabaseWriterClient).mockResolvedValue({
      auth: {
        exchangeCodeForSession: async (code: string) =>
          code === 'good'
            ? { data: { user: { id: 'u1', email: 'a@example.com' } }, error: null }
            : { data: { user: null }, error: new Error('bad code') },
        signOut: async () => ({ error: null }),
      },
    } as never)
  })
  afterEach(() => vi.clearAllMocks())

  it('lands on today at the public address', async () => {
    vi.mocked(provisionUser).mockResolvedValue({ status: 'ACTIVE' } as never)
    expect(await visit('?code=good')).toBe('https://ledger.example.com/today')
  })

  it('turns a blocked account away at the public address', async () => {
    vi.mocked(provisionUser).mockResolvedValue({ status: 'BLOCKED' } as never)
    expect(await visit('?code=good')).toBe('https://ledger.example.com/sign-in?reason=blocked')
  })

  it.each(['', '?code=bad'])(
    'returns to sign-in at the public address for "%s"',
    async (search) => {
      expect(await visit(search)).toBe('https://ledger.example.com/sign-in?reason=callback')
    },
  )
})
