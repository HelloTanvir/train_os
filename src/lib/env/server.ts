import 'server-only'
import { z } from 'zod'

/** Server-only configuration. Importing this from a client component is a build error. */
const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  SUPER_ADMIN_EMAIL: z.email(),
  /** Self-hosting only. See lib/auth/supabase-fetch.ts. */
  SUPABASE_INTERNAL_URL: z.url().optional(),
  /** Notifications on a locked phone. Without both, they are not offered. */
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  /** Lets anyone in as a guest. Only for an installation that holds nobody's real training. */
  GUEST_DEMO: z.enum(['true', 'false']).optional(),
})

let cached: z.infer<typeof serverEnvSchema> | undefined

/** Validated on first use, for the same reason as `clientEnv`. */
export function serverEnv(): z.infer<typeof serverEnvSchema> {
  if (cached) return cached

  const parsed = serverEnvSchema.safeParse(process.env)
  if (!parsed.success) {
    throw new Error(
      `Server environment is not configured. Copy .env.example to .env and fill it in.\n${z.prettifyError(parsed.error)}`,
    )
  }

  cached = parsed.data
  return cached
}
