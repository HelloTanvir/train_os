import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { clientEnv } from '@/lib/env/client'
import { supabaseFetch } from './supabase-fetch'

/**
 * For Server Components, which cannot write cookies.
 *
 * `setAll` is deliberately omitted rather than wrapped in a swallowed try/catch: @supabase/ssr
 * supports a read-only cookie store precisely for this case, and the middleware is what
 * refreshes the session and writes the rotated tokens back.
 */
export async function createSupabaseReaderClient() {
  const cookieStore = await cookies()

  return createServerClient(
    clientEnv().NEXT_PUBLIC_SUPABASE_URL,
    clientEnv().NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { global: { fetch: supabaseFetch }, cookies: { getAll: () => cookieStore.getAll() } },
  )
}

/**
 * For Server Actions and Route Handlers, which can write cookies. Sign-in, sign-up and the
 * OAuth callback need this — they are the requests that mint a session in the first place.
 */
export async function createSupabaseWriterClient() {
  const cookieStore = await cookies()

  return createServerClient(
    clientEnv().NEXT_PUBLIC_SUPABASE_URL,
    clientEnv().NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: { fetch: supabaseFetch },
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options)
          }
        },
      },
    },
  )
}
