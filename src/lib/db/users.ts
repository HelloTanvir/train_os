import 'server-only'
import type { Role, Unit, UserStatus } from '@/lib/validation/domain'
import { db } from './client'
import { CONSTRAINTS } from './constraints'
import { isUniqueViolation } from './errors'

export interface AuthIdentity {
  id: string
  email: string
  /** From the OAuth profile or the sign-up form. Falls back to the email's local part. */
  displayName?: string | undefined
}

export interface UserRecord {
  id: string
  email: string
  displayName: string
  role: Role
  status: UserStatus
  unitPreference: Unit
  /** Weekdays, Sunday as 0. Empty means whenever it suits them. */
  trainingDays: number[]
}

const SELECT = {
  id: true,
  email: true,
  displayName: true,
  role: true,
  status: true,
  unitPreference: true,
  trainingDays: true,
} as const

function fallbackDisplayName(email: string): string {
  const local = email.split('@')[0] ?? email
  return local.length > 0 ? local : email
}

/**
 * Reconciles a Supabase auth identity with its application row, creating it on first
 * sign-in and touching `lastSeenAt` afterwards.
 *
 * Also where the super-admin bootstrap actually takes effect: whoever signs in with
 * SUPER_ADMIN_EMAIL is promoted, but only while the seat is empty. The partial unique index
 * on the role is the real guarantee — this function loses the race gracefully rather than
 * relying on having checked first.
 */
export async function provisionUser(
  identity: AuthIdentity,
  superAdminEmail: string,
): Promise<UserRecord> {
  const claimsSuperAdmin = identity.email.toLowerCase() === superAdminEmail.toLowerCase()
  const existing = await db().user.findUnique({ where: { id: identity.id }, select: SELECT })

  if (existing) {
    const shouldPromote = claimsSuperAdmin && existing.role !== 'SUPER_ADMIN'
    const emailChanged = existing.email !== identity.email

    if (shouldPromote) {
      const promoted = await promoteToSuperAdmin(identity.id)
      if (promoted) return promoted
    }

    return db().user.update({
      where: { id: identity.id },
      data: { lastSeenAt: new Date(), ...(emailChanged ? { email: identity.email } : {}) },
      select: SELECT,
    })
  }

  const displayName = identity.displayName?.trim() || fallbackDisplayName(identity.email)

  if (claimsSuperAdmin) {
    try {
      return await db().user.create({
        data: { id: identity.id, email: identity.email, displayName, role: 'SUPER_ADMIN' },
        select: SELECT,
      })
    } catch (error) {
      if (!isUniqueViolation(error, CONSTRAINTS.oneSuperAdmin)) throw error
      // The seat was taken between the check and the insert. Fall through as a member.
    }
  }

  return db().user.create({
    data: { id: identity.id, email: identity.email, displayName },
    select: SELECT,
  })
}

/** Returns null when the seat is already taken, which is not an error. */
async function promoteToSuperAdmin(id: string): Promise<UserRecord | null> {
  try {
    return await db().user.update({
      where: { id },
      data: { role: 'SUPER_ADMIN', status: 'ACTIVE', lastSeenAt: new Date() },
      select: SELECT,
    })
  } catch (error) {
    if (isUniqueViolation(error, CONSTRAINTS.oneSuperAdmin)) return null
    throw error
  }
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  return db().user.findUnique({ where: { id }, select: SELECT })
}

export async function findUserStatus(id: string): Promise<UserStatus | null> {
  const row = await db().user.findUnique({ where: { id }, select: { status: true } })
  return row?.status ?? null
}
