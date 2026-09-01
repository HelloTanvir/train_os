import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Actor } from '@/lib/auth/permissions'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { db } from './client'
import {
  ModerationRefused,
  deleteUser,
  listPeople,
  setUserBlocked,
  setUserRole,
} from './admin-people'
import { startSession } from './sessions-write'

// Removing the Supabase auth identity is the one network call in this path. Stubbed so the
// row-level guarantees can be tested without a project; the failure branch is asserted too.
const deleteAuthUser = vi.fn(async () => ({ error: null as { message: string } | null }))
vi.mock('@/lib/auth/supabase-admin', () => ({
  supabaseAdmin: () => ({ auth: { admin: { deleteUser: deleteAuthUser } } }),
}))

const hasDatabase = Boolean(process.env.DATABASE_URL)

const actorFor = (user: { id: string; email: string }, role: Actor['role'] = 'SUPER_ADMIN') => ({
  id: user.id,
  email: user.email,
  role,
  status: 'ACTIVE' as const,
})

describe.skipIf(!hasDatabase).sequential('moderation', () => {
  beforeEach(async () => {
    await deleteTestUsers()
    deleteAuthUser.mockClear()
    deleteAuthUser.mockResolvedValue({ error: null })
  })

  afterAll(async () => {
    await deleteTestUsers()
  })

  async function owner() {
    const user = await createTestUser('owner')
    await db().user.update({ where: { id: user.id }, data: { role: 'SUPER_ADMIN' } })
    return { ...user, role: 'SUPER_ADMIN' as const }
  }

  it('blocks a member and records who did it', async () => {
    const boss = await owner()
    const member = await createTestUser('member')

    await setUserBlocked(actorFor(boss), member.id, true)

    const after = await db().user.findUniqueOrThrow({ where: { id: member.id } })
    expect(after.status).toBe('BLOCKED')

    const audit = await db().adminAction.findFirst({
      where: { targetUserId: member.id },
      orderBy: { createdAt: 'desc' },
    })
    expect(audit).toMatchObject({
      action: 'BLOCK',
      actorEmail: boss.email,
      targetEmail: member.email,
    })
  })

  it('unblocks again', async () => {
    const boss = await owner()
    const member = await createTestUser('member')

    await setUserBlocked(actorFor(boss), member.id, true)
    await setUserBlocked(actorFor(boss), member.id, false)

    expect((await db().user.findUniqueOrThrow({ where: { id: member.id } })).status).toBe('ACTIVE')
  })

  it('promotes and demotes', async () => {
    const boss = await owner()
    const member = await createTestUser('member')

    await setUserRole(actorFor(boss), member.id, 'ADMIN')
    expect((await db().user.findUniqueOrThrow({ where: { id: member.id } })).role).toBe('ADMIN')

    await setUserRole(actorFor(boss), member.id, 'USER')
    expect((await db().user.findUniqueOrThrow({ where: { id: member.id } })).role).toBe('USER')
  })

  it('refuses a content admin outright', async () => {
    const boss = await owner()
    const admin = await createTestUser('contentadmin')
    const member = await createTestUser('member')
    await db().user.update({ where: { id: admin.id }, data: { role: 'ADMIN' } })

    await expect(setUserBlocked(actorFor(admin, 'ADMIN'), member.id, true)).rejects.toThrow(
      ModerationRefused,
    )
    expect((await db().user.findUniqueOrThrow({ where: { id: member.id } })).status).toBe('ACTIVE')
    expect(boss.id).toBeDefined()
  })

  it('protects the owner account from itself', async () => {
    const boss = await owner()

    await expect(setUserBlocked(actorFor(boss), boss.id, true)).rejects.toThrow(/protected/)
    await expect(setUserRole(actorFor(boss), boss.id, 'USER')).rejects.toThrow(/protected/)
    await expect(deleteUser(actorFor(boss), boss.id)).rejects.toThrow(/protected/)

    const after = await db().user.findUniqueOrThrow({ where: { id: boss.id } })
    expect(after).toMatchObject({ role: 'SUPER_ADMIN', status: 'ACTIVE' })
  })

  it('refuses to hand out a second owner account', async () => {
    const boss = await owner()
    const member = await createTestUser('member')

    // The panel's own schema cannot express this request, but the query layer refuses it
    // anyway rather than trusting that the form is the only way in.
    await expect(setUserRole(actorFor(boss), member.id, 'SUPER_ADMIN')).rejects.toThrow(
      /exactly one owner/,
    )
  })

  it('deletes an account and everything under it, keeping the record of it', async () => {
    const boss = await owner()
    const member = await createTestUser('doomed')

    const programId = await giveUserAProgram(member.id)
    const day = await db().programDay.findFirstOrThrow({ where: { programId } })
    await startSession(member.id, day.id, 1)

    await deleteUser(actorFor(boss), member.id, 'spam')

    expect(await db().user.findUnique({ where: { id: member.id } })).toBeNull()
    expect(await db().program.count({ where: { userId: member.id } })).toBe(0)
    expect(await db().session.count({ where: { userId: member.id } })).toBe(0)
    expect(deleteAuthUser).toHaveBeenCalledWith(member.id)

    // The audit row is the only thing that outlives the account, which is the whole reason
    // AdminAction holds no foreign keys.
    const audit = await db().adminAction.findFirst({ where: { targetUserId: member.id } })
    expect(audit).toMatchObject({ action: 'DELETE', targetEmail: member.email, reason: 'spam' })
  })

  it('says so when the rows went but the sign-in did not', async () => {
    const boss = await owner()
    const member = await createTestUser('halfgone')
    deleteAuthUser.mockResolvedValue({ error: { message: 'network down' } })

    await expect(deleteUser(actorFor(boss), member.id)).rejects.toThrow(/could not be removed/)
    expect(await db().user.findUnique({ where: { id: member.id } })).toBeNull()
  })

  it('finds the accounts that signed up and never came back', async () => {
    const member = await createTestUser('ghost')
    await db().user.update({
      where: { id: member.id },
      data: { createdAt: new Date('2020-01-01') },
    })

    const stale = await listPeople({ stale: 30, page: 1 })
    expect(stale.rows.some((row) => row.id === member.id)).toBe(true)
  })

  it('does not call an account stale when it has sessions', async () => {
    const member = await createTestUser('regular')
    await db().user.update({
      where: { id: member.id },
      data: { createdAt: new Date('2020-01-01') },
    })

    const programId = await giveUserAProgram(member.id)
    const day = await db().programDay.findFirstOrThrow({ where: { programId } })
    await startSession(member.id, day.id, 1)

    const stale = await listPeople({ stale: 30, page: 1 })
    expect(stale.rows.some((row) => row.id === member.id)).toBe(false)
  })
})
