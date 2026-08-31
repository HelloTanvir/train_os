'use client'

import { createBrowserClient } from '@supabase/ssr'
import { clientEnv } from '@/lib/env/client'

type BrowserClient = ReturnType<typeof createBrowserClient>

let client: BrowserClient | undefined

/**
 * One client per browser tab. Two would mean two GoTrue instances racing to refresh the
 * same token, which shows up as random sign-outs.
 */
export function supabaseBrowser(): BrowserClient {
  client ??= createBrowserClient(
    clientEnv().NEXT_PUBLIC_SUPABASE_URL,
    clientEnv().NEXT_PUBLIC_SUPABASE_ANON_KEY,
  )
  return client
}
