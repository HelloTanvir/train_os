import 'server-only'
import { notFound, redirect } from 'next/navigation'
import type { UserRecord } from '@/lib/db/users'
import { canManageContent, canManageUsers } from './permissions'
import { getCurrentUser } from './session'

export const SIGN_IN_PATH = '/sign-in'
export const BLOCKED_PATH = '/sign-in?reason=blocked'

/**
 * Every protected server component and server action starts here. The middleware already
 * turns most unauthenticated requests around; this is the check that actually holds, because
 * a server action is reachable without ever passing through a page render.
 */
export async function requireUser(): Promise<UserRecord> {
  const user = await getCurrentUser()
  if (!user) redirect(SIGN_IN_PATH)
  if (user.status === 'BLOCKED') redirect(BLOCKED_PATH)
  return user
}

/**
 * Content administration: exercises, guides, media. Both admin roles.
 *
 * 404 rather than 403 — there is no reason to confirm to a member that an admin panel is
 * there at all.
 */
export async function requireContentAdmin(): Promise<UserRecord> {
  const user = await requireUser()
  if (!canManageContent(user)) notFound()
  return user
}

/** User administration: block, unblock, delete, change role. The owner account only. */
export async function requireSuperAdmin(): Promise<UserRecord> {
  const user = await requireUser()
  if (!canManageUsers(user)) notFound()
  return user
}
