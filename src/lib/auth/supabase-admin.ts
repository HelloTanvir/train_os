import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { clientEnv } from '@/lib/env/client'
import { serverEnv } from '@/lib/env/server'
import { supabaseFetch } from './supabase-fetch'

/**
 * The service-role client. Bypasses RLS and can delete auth identities, which is why it
 * exists at all: deleting only the application rows would leave an auth identity that signs
 * straight back in and gets re-provisioned.
 *
 * No session persistence — this client is never acting on behalf of a browser.
 */
export function supabaseAdmin() {
  return createClient(clientEnv().NEXT_PUBLIC_SUPABASE_URL, serverEnv().SUPABASE_SERVICE_ROLE_KEY, {
    global: { fetch: supabaseFetch },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
