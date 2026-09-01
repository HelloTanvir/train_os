import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { supabaseAdmin } from '@/lib/auth/supabase-admin'
import { checkModeration, type Actor } from '@/lib/auth/permissions'
import type { AdminActionType, Role, UserStatus } from '@/lib/validation/domain'
import { ADMIN_PAGE_SIZE, type PeopleSearch } from '@/lib/validation/admin'
import { db } from './client'

export interface PersonRow {
  id: string
  email: string
  displayName: string
  role: Role
  status: UserStatus
  createdAt: Date
  lastSeenAt: Date
  sessionCount: number
}

export async function listPeople(search: PeopleSearch) {
  const staleBefore = search.stale
    ? new Date(Date.now() - search.stale * 24 * 60 * 60 * 1000)
    : null

  const where: Prisma.UserWhereInput = {
    ...(search.q
      ? {
          OR: [
            { email: { contains: search.q, mode: 'insensitive' } },
            { displayName: { contains: search.q, mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(search.role ? { role: search.role } : {}),
    // Open sign-up means spam accounts turn up eventually. This is the one-pass clear-out.
    ...(staleBefore ? { createdAt: { lt: staleBefore }, sessions: { none: {} } } : {}),
  }

  const [total, rows] = await Promise.all([
    db().user.count({ where }),
    db().user.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      skip: (search.page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        status: true,
        createdAt: true,
        lastSeenAt: true,
        _count: { select: { sessions: true } },
      },
    }),
  ])

  return {
    rows: rows.map(({ _count, ...row }) => ({ ...row, sessionCount: _count.sessions })),
    total,
    page: search.page,
    pageCount: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
  }
}

export async function listRecentAdminActions(limit = 30) {
  return db().adminAction.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      actorEmail: true,
      targetEmail: true,
      action: true,
      reason: true,
      createdAt: true,
    },
  })
}

export class ModerationRefused extends Error {
  constructor(
    message: string,
    readonly reason: string,
  ) {
    super(message)
    this.name = 'ModerationRefused'
  }
}

/**
 * The single gate every moderation action goes through.
 *
 * §6 requires the super-admin protection at the query layer rather than in the UI, so the
 * check happens here — after the target is read and before anything is written — and every
 * caller is forced through it by having no other way to reach the writes below.
 */
async function authorise(
  actor: Actor & { email: string },
  targetUserId: string,
  action: AdminActionType,
  nextRole?: Role,
) {
  const target = await db().user.findUnique({
    where: { id: targetUserId },
    select: { id: true, email: true, role: true, status: true },
  })
  if (!target) throw new ModerationRefused('That account no longer exists.', 'NOT_FOUND')

  const verdict = checkModeration(actor, target, action, nextRole)
  if (!verdict.allowed) throw new ModerationRefused(verdict.message, verdict.reason)

  return target
}

/** Written before the action is carried out, so a delete's own record survives it. */
async function recordAction(input: {
  actor: Actor & { email: string }
  target: { id: string; email: string }
  action: AdminActionType
  reason?: string | undefined
}): Promise<void> {
  await db().adminAction.create({
    data: {
      actorUserId: input.actor.id,
      actorEmail: input.actor.email,
      targetUserId: input.target.id,
      targetEmail: input.target.email,
      action: input.action,
      reason: input.reason ?? null,
    },
  })
}

export async function setUserBlocked(
  actor: Actor & { email: string },
  targetUserId: string,
  blocked: boolean,
): Promise<void> {
  const action: AdminActionType = blocked ? 'BLOCK' : 'UNBLOCK'
  const target = await authorise(actor, targetUserId, action)

  await recordAction({ actor, target, action })
  await db().user.update({
    where: { id: targetUserId },
    data: { status: blocked ? 'BLOCKED' : 'ACTIVE' },
  })
}

export async function setUserRole(
  actor: Actor & { email: string },
  targetUserId: string,
  role: Role,
): Promise<void> {
  const target = await authorise(actor, targetUserId, 'ROLE_CHANGE', role)

  await recordAction({ actor, target, action: 'ROLE_CHANGE', reason: `to ${role}` })
  await db().user.update({ where: { id: targetUserId }, data: { role } })
}

/**
 * Deletes the account and everything under it.
 *
 * The audit row is written first, on purpose: it is the only thing that will still exist
 * afterwards. The Supabase auth identity goes too — deleting only the application rows
 * would leave an account that signs straight back in and gets re-provisioned, which is the
 * opposite of what the confirmation dialog promised.
 */
export async function deleteUser(
  actor: Actor & { email: string },
  targetUserId: string,
  reason?: string,
): Promise<void> {
  const target = await authorise(actor, targetUserId, 'DELETE')

  await recordAction({ actor, target, action: 'DELETE', reason })
  await db().user.delete({ where: { id: targetUserId } })

  const { error } = await supabaseAdmin().auth.admin.deleteUser(targetUserId)
  if (error) {
    throw new ModerationRefused(
      `The account's data is gone, but its sign-in could not be removed: ${error.message}. Remove it in Supabase.`,
      'AUTH_DELETE_FAILED',
    )
  }
}
