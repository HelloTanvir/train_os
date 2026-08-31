import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { db } from './client'
import { provisionUser } from './users'

/**
 * Runs against the local Postgres from docker-compose (and the service container in CI).
 * Skipped rather than failed when there is no database, so the pure unit suite still runs
 * on a machine that has not started one.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL)

const OWNER_EMAIL = 'owner@ledger.test'
const created: string[] = []

async function provisionAndTrack(...args: Parameters<typeof provisionUser>) {
  const user = await provisionUser(...args)
  created.push(user.id)
  return user
}

describe.skipIf(!hasDatabase)('provisionUser', () => {
  beforeAll(async () => {
    await db().user.deleteMany({ where: { email: { endsWith: '@ledger.test' } } })
  })

  afterEach(async () => {
    if (created.length > 0) {
      await db().user.deleteMany({ where: { id: { in: created.splice(0) } } })
    }
    await db().user.deleteMany({ where: { email: { endsWith: '@ledger.test' } } })
  })

  it('creates a member on first sign-in', async () => {
    const user = await provisionAndTrack({ id: 'auth-1', email: 'rifat@ledger.test' }, OWNER_EMAIL)

    expect(user).toMatchObject({
      id: 'auth-1',
      email: 'rifat@ledger.test',
      role: 'USER',
      status: 'ACTIVE',
      unitPreference: 'KG',
    })
  })

  it('falls back to the email local part for a display name', async () => {
    const user = await provisionAndTrack({ id: 'auth-2', email: 'sadia@ledger.test' }, OWNER_EMAIL)
    expect(user.displayName).toBe('sadia')
  })

  it('prefers a supplied display name', async () => {
    const user = await provisionAndTrack(
      { id: 'auth-3', email: 'nabil@ledger.test', displayName: '  Nabil Ahmed  ' },
      OWNER_EMAIL,
    )
    expect(user.displayName).toBe('Nabil Ahmed')
  })

  it('is idempotent — signing in again does not create a second row', async () => {
    await provisionAndTrack({ id: 'auth-4', email: 'again@ledger.test' }, OWNER_EMAIL)
    await provisionUser({ id: 'auth-4', email: 'again@ledger.test' }, OWNER_EMAIL)

    const count = await db().user.count({ where: { email: 'again@ledger.test' } })
    expect(count).toBe(1)
  })

  it('picks up an email change from the auth provider', async () => {
    await provisionAndTrack({ id: 'auth-5', email: 'old@ledger.test' }, OWNER_EMAIL)
    const updated = await provisionUser({ id: 'auth-5', email: 'new@ledger.test' }, OWNER_EMAIL)
    expect(updated.email).toBe('new@ledger.test')
  })

  it('promotes whoever signs in with the configured owner email', async () => {
    const user = await provisionAndTrack({ id: 'auth-6', email: OWNER_EMAIL }, OWNER_EMAIL)
    expect(user.role).toBe('SUPER_ADMIN')
  })

  it('matches the owner email case-insensitively', async () => {
    const user = await provisionAndTrack({ id: 'auth-7', email: 'Owner@Ledger.TEST' }, OWNER_EMAIL)
    expect(user.role).toBe('SUPER_ADMIN')
  })

  it('promotes an existing member if the owner email is set to theirs later', async () => {
    await provisionAndTrack({ id: 'auth-8', email: 'late@ledger.test' }, OWNER_EMAIL)
    const promoted = await provisionUser(
      { id: 'auth-8', email: 'late@ledger.test' },
      'late@ledger.test',
    )
    expect(promoted.role).toBe('SUPER_ADMIN')
  })

  it('leaves a new claimant as a member when the seat is already taken', async () => {
    await provisionAndTrack({ id: 'auth-9', email: OWNER_EMAIL }, OWNER_EMAIL)

    // The deployment's owner email changed after a super admin already existed.
    const second = await provisionAndTrack(
      { id: 'auth-10', email: 'second-owner@ledger.test' },
      'second-owner@ledger.test',
    )

    expect(second.role).toBe('USER')
    expect(await db().user.count({ where: { role: 'SUPER_ADMIN' } })).toBe(1)
  })

  it('leaves an existing member unpromoted when the seat is already taken', async () => {
    await provisionAndTrack({ id: 'auth-11', email: OWNER_EMAIL }, OWNER_EMAIL)
    await provisionAndTrack({ id: 'auth-12', email: 'hopeful@ledger.test' }, OWNER_EMAIL)

    const stillMember = await provisionUser(
      { id: 'auth-12', email: 'hopeful@ledger.test' },
      'hopeful@ledger.test',
    )

    expect(stillMember.role).toBe('USER')
  })
})
