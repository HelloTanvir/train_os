import { describe, expect, it } from 'vitest'
import type { Actor, Target } from './permissions'
import { canManageContent, canManageUsers, checkModeration } from './permissions'

const superAdmin: Actor = { id: 'owner', role: 'SUPER_ADMIN', status: 'ACTIVE' }
const admin: Actor = { id: 'admin', role: 'ADMIN', status: 'ACTIVE' }
const member: Actor = { id: 'member', role: 'USER', status: 'ACTIVE' }

const memberTarget: Target = { id: 'member', role: 'USER' }
const adminTarget: Target = { id: 'admin', role: 'ADMIN' }
const superAdminTarget: Target = { id: 'owner', role: 'SUPER_ADMIN' }

describe('canManageContent', () => {
  it('admits both admin roles', () => {
    expect(canManageContent(superAdmin)).toBe(true)
    expect(canManageContent(admin)).toBe(true)
  })

  it('refuses ordinary members', () => {
    expect(canManageContent(member)).toBe(false)
  })

  it('refuses a blocked admin', () => {
    expect(canManageContent({ ...admin, status: 'BLOCKED' })).toBe(false)
  })
})

describe('canManageUsers', () => {
  it('is the super admin only', () => {
    expect(canManageUsers(superAdmin)).toBe(true)
    expect(canManageUsers(admin)).toBe(false)
    expect(canManageUsers(member)).toBe(false)
  })

  it('refuses a blocked super admin', () => {
    expect(canManageUsers({ ...superAdmin, status: 'BLOCKED' })).toBe(false)
  })
})

describe('checkModeration', () => {
  it('lets the super admin block a member', () => {
    expect(checkModeration(superAdmin, memberTarget, 'BLOCK').allowed).toBe(true)
  })

  it('lets the super admin promote a member to admin', () => {
    expect(checkModeration(superAdmin, memberTarget, 'ROLE_CHANGE', 'ADMIN').allowed).toBe(true)
  })

  it('lets the super admin demote an admin', () => {
    expect(checkModeration(superAdmin, adminTarget, 'ROLE_CHANGE', 'USER').allowed).toBe(true)
  })

  it('refuses a content admin outright', () => {
    const result = checkModeration(admin, memberTarget, 'BLOCK')
    expect(result).toMatchObject({ allowed: false, reason: 'NOT_SUPER_ADMIN' })
  })

  it('refuses an ordinary member outright', () => {
    expect(checkModeration(member, memberTarget, 'DELETE')).toMatchObject({
      allowed: false,
      reason: 'NOT_SUPER_ADMIN',
    })
  })

  it('refuses a blocked super admin', () => {
    expect(
      checkModeration({ ...superAdmin, status: 'BLOCKED' }, memberTarget, 'BLOCK'),
    ).toMatchObject({ allowed: false, reason: 'ACTOR_BLOCKED' })
  })

  it.each(['BLOCK', 'UNBLOCK', 'DELETE', 'ROLE_CHANGE'] as const)(
    'protects the super admin row against %s, even from itself',
    (action) => {
      expect(checkModeration(superAdmin, superAdminTarget, action, 'USER')).toMatchObject({
        allowed: false,
        reason: 'TARGET_IS_SUPER_ADMIN',
      })
    },
  )

  it('refuses to grant super admin from the panel', () => {
    expect(checkModeration(superAdmin, memberTarget, 'ROLE_CHANGE', 'SUPER_ADMIN')).toMatchObject({
      allowed: false,
      reason: 'CANNOT_GRANT_SUPER_ADMIN',
    })
  })

  it('refuses a role change with no target role', () => {
    expect(checkModeration(superAdmin, memberTarget, 'ROLE_CHANGE')).toMatchObject({
      allowed: false,
      reason: 'ROLE_UNCHANGED',
    })
  })

  it('refuses a role change that changes nothing', () => {
    expect(checkModeration(superAdmin, adminTarget, 'ROLE_CHANGE', 'ADMIN')).toMatchObject({
      allowed: false,
      reason: 'ROLE_UNCHANGED',
    })
  })
})
