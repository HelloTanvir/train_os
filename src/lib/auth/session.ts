import 'server-only'
import { db } from '@/lib/db/client'
import { findUserById, provisionUser, type UserRecord } from '@/lib/db/users'
import { serverEnv } from '@/lib/env/server'
import { createSupabaseReaderClient } from './supabase-server'

/** Coarse enough to be useful in the people list, cheap enough to not write on every render. */
const LAST_SEEN_THROTTLE_MS = 15 * 60 * 1000

/** The name given at sign-up or by the OAuth provider, when there was one. */
export function displayNameFromMetadata(metadata: Record<string, unknown>): string | undefined {
  for (const key of ['full_name', 'name', 'display_name'] as const) {
    const value = metadata[key]
    if (typeof value === 'string' && value.trim().length > 0) return value.trim()
  }
  return undefined
}

/**
 * The signed-in user, or null.
 *
 * Reads first and only provisions on a miss. Provisioning normally happens once, at sign-in
 * or in the OAuth callback; the fallback here covers the case where a valid session exists
 * without an application row, which would otherwise bounce the user between the sign-in page
 * and the app forever.
 */
export async function getCurrentUser(): Promise<UserRecord | null> {
  const supabase = await createSupabaseReaderClient()
  const { data, error } = await supabase.auth.getUser()

  const authUser = data.user
  if (error || !authUser?.email) return null

  const existing = await findUserById(authUser.id)
  if (existing) return existing

  return provisionUser(
    {
      id: authUser.id,
      email: authUser.email,
      displayName: displayNameFromMetadata(authUser.user_metadata ?? {}),
    },
    serverEnv().SUPER_ADMIN_EMAIL,
  )
}

/**
 * Records that the user is around, at most once every quarter of an hour.
 *
 * The throttle is the WHERE clause rather than a read followed by a write, so this stays a
 * single statement no matter how many components render.
 */
export async function touchLastSeen(userId: string): Promise<void> {
  await db().user.updateMany({
    where: { id: userId, lastSeenAt: { lt: new Date(Date.now() - LAST_SEEN_THROTTLE_MS) } },
    data: { lastSeenAt: new Date() },
  })
}
