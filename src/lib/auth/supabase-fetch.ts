import 'server-only'
import { clientEnv } from '@/lib/env/client'
import { serverEnv } from '@/lib/env/server'

/**
 * How server code reaches Supabase when the two run side by side.
 *
 * Self-hosted, the public address is only open to devices on the private network, and the
 * container Ledger runs in is not one of them. SUPABASE_INTERNAL_URL names the direct way in.
 *
 * Only the request is redirected. The clients keep the public address, because it names the auth
 * cookie the browser has to find, and it is what Google sign-in and uploaded clips link to.
 */
export const supabaseFetch: typeof fetch = (input, init) => {
  const internal = serverEnv().SUPABASE_INTERNAL_URL
  if (!internal || input instanceof Request) return fetch(input, init)

  const url = new URL(input)
  if (url.origin !== new URL(clientEnv().NEXT_PUBLIC_SUPABASE_URL).origin) return fetch(input, init)
  return fetch(new URL(url.pathname + url.search, internal), init)
}
