import { z } from 'zod'

/**
 * Public configuration. These are inlined into the browser bundle at build time, so
 * everything here is world-readable by design — nothing secret belongs in this file.
 */
const clientEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.url(),
})

let cached: z.infer<typeof clientEnvSchema> | undefined

/**
 * Validated on first use rather than at import, so that `next build` on a machine with no
 * secrets — CI, a fresh clone — still compiles. Anything that genuinely needs Supabase
 * fails loudly the moment it is asked to do work.
 */
export function clientEnv(): z.infer<typeof clientEnvSchema> {
  if (cached) return cached

  /*
   * Read through explicit property access rather than passing `process.env` wholesale:
   * Next.js only substitutes literal `process.env.NEXT_PUBLIC_X` expressions, so a
   * destructure or a spread would arrive empty in the browser.
   */
  const parsed = clientEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  })

  if (!parsed.success) {
    throw new Error(
      `Public environment is not configured. Copy .env.example to .env.local and fill it in.\n${z.prettifyError(parsed.error)}`,
    )
  }

  cached = parsed.data
  return cached
}
