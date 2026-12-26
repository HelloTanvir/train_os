import { createClient } from '@supabase/supabase-js'
import { requireEnv } from './db'

/** The service-role client for scripts, kept apart from src/lib/auth for the reason in ./db.ts. */
export const scriptSupabase = createClient(
  process.env.SUPABASE_INTERNAL_URL || requireEnv('NEXT_PUBLIC_SUPABASE_URL'),
  requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
  { auth: { persistSession: false, autoRefreshToken: false } },
)
