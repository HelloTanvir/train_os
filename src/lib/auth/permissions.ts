import type { AdminActionType, Role, UserStatus } from '@/lib/validation/domain'

export interface Actor {
  id: string
  role: Role
  status: UserStatus
}

export interface Target {
  id: string
  role: Role
}

export type PermissionDenialReason =
  | 'ACTOR_BLOCKED'
  | 'NOT_SUPER_ADMIN'
  | 'TARGET_IS_SUPER_ADMIN'
  | 'CANNOT_GRANT_SUPER_ADMIN'
  | 'ROLE_UNCHANGED'

export type PermissionCheck =
  { allowed: true } | { allowed: false; reason: PermissionDenialReason; message: string }

const ALLOWED: PermissionCheck = { allowed: true }

function deny(reason: PermissionDenialReason, message: string): PermissionCheck {
  return { allowed: false, reason, message }
}

/** Exercises, guides and media. Both admin roles. */
export function canManageContent(actor: Actor): boolean {
  return actor.status === 'ACTIVE' && (actor.role === 'ADMIN' || actor.role === 'SUPER_ADMIN')
}

/** User accounts. The super admin only — an ADMIN manages content, never people. */
export function canManageUsers(actor: Actor): boolean {
  return actor.status === 'ACTIVE' && actor.role === 'SUPER_ADMIN'
}

/**
 * Whether one user may perform a moderation action on another.
 *
 * The super admin row is untouchable — not blockable, not deletable, not demotable, by
 * anyone including itself. §6 requires that guarantee at the query layer rather than in the
 * UI, so every path that moderates a user runs through this function, and the database
 * additionally refuses a second SUPER_ADMIN via a partial unique index.
 *
 * Returns a reason rather than throwing, because the caller has to render it: "you cannot
 * demote the owner account" is information the admin panel should show, not an exception.
 */
export function checkModeration(
  actor: Actor,
  target: Target,
  action: AdminActionType,
  nextRole?: Role,
): PermissionCheck {
  if (actor.status === 'BLOCKED') {
    return deny('ACTOR_BLOCKED', 'A blocked account cannot manage users.')
  }

  if (actor.role !== 'SUPER_ADMIN') {
    return deny('NOT_SUPER_ADMIN', 'Only the owner account can manage users.')
  }

  if (target.role === 'SUPER_ADMIN') {
    return deny(
      'TARGET_IS_SUPER_ADMIN',
      'The owner account is protected. It cannot be blocked, deleted or demoted — including by itself.',
    )
  }

  if (action === 'ROLE_CHANGE') {
    if (nextRole === undefined) {
      return deny('ROLE_UNCHANGED', 'A role change needs a role to change to.')
    }
    if (nextRole === 'SUPER_ADMIN') {
      return deny(
        'CANNOT_GRANT_SUPER_ADMIN',
        'There is exactly one owner account and it is set by the deployment, not from the panel.',
      )
    }
    if (nextRole === target.role) {
      return deny('ROLE_UNCHANGED', `That account is already ${nextRole.toLowerCase()}.`)
    }
  }

  return ALLOWED
}
