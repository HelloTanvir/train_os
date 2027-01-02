import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db/client'
import { getActiveProgram } from '@/lib/db/programs'
import { getLastSession, getPreviousPerformance, getProgramProgress } from '@/lib/db/sessions'
import * as sessionsWrite from '@/lib/db/sessions-write'
import { missedSessionCount, nextScheduledSession, scheduleFor } from '@/lib/program/schedule'
import { createTestUser, deleteTestUsers } from '@test/fixtures/db'
import { createGuest, deleteExpiredGuests } from './guest'
import { GUEST_EMAIL_DOMAIN, isGuestEmail } from './guest-email'
import { createSampleHistory } from './sample-history'

const auth = vi.hoisted(() => ({
  createUser: vi.fn(),
  deleteUser: vi.fn(),
}))
vi.mock('@/lib/auth/supabase-admin', () => ({ supabaseAdmin: () => ({ auth: { admin: auth } }) }))

const hasDatabase = Boolean(process.env.DATABASE_URL)
const DAY_MS = 24 * 60 * 60 * 1000

describe.skipIf(!hasDatabase).sequential('the sample history', () => {
  const now = new Date()
  let userId = ''

  beforeAll(async () => {
    await deleteTestUsers()
    userId = (await createTestUser('sample')).id
    await createSampleHistory(userId, now)
  }, 60_000)
  afterAll(deleteTestUsers)

  const sessions = () =>
    db().session.findMany({
      where: { userId },
      orderBy: { startedAt: 'asc' },
      include: { setLogs: true, programDay: { include: { program: true } } },
    })

  it('stops in the middle of the second block, with a workout up next', async () => {
    const program = (await getActiveProgram(userId))!
    const progress = await getProgramProgress(userId, program.rootProgramId)
    const next = nextScheduledSession(scheduleFor(program, progress))

    expect(next).toMatchObject({ weekIndex: 3, dayIndex: 2 })
    expect(await db().program.count({ where: { userId, status: 'ACTIVE' } })).toBe(1)
    expect(await db().session.count({ where: { userId, status: 'IN_PROGRESS' } })).toBe(0)
  })

  it('does not open on a missed workout', async () => {
    const last = (await getLastSession(userId))!.startedAt
    const daysSinceLastSession = Math.floor((now.getTime() - last.getTime()) / DAY_MS)
    expect(daysSinceLastSession).toBe(2)
    expect(missedSessionCount({ daysSinceLastSession, daysPerWeek: 4 })).toBe(0)
  })

  it('dates everything in the order it happened, and nothing in the future', async () => {
    let before = 0
    for (const { startedAt, endedAt, setLogs, programDay } of await sessions()) {
      const { createdAt, archivedAt } = programDay.program
      expect(startedAt.getTime()).toBeGreaterThan(before)
      expect(createdAt.getTime()).toBeLessThan(startedAt.getTime())
      if (archivedAt) expect(archivedAt.getTime()).toBeGreaterThanOrEqual(endedAt!.getTime())
      for (const { completedAt } of setLogs) {
        expect(completedAt.getTime()).toBeGreaterThan(startedAt.getTime())
        expect(completedAt.getTime()).toBeLessThan(endedAt!.getTime())
      }
      before = endedAt!.getTime()
    }
    expect(before).toBeLessThan(now.getTime())
  })

  it('shows Ledger adapting: more sets, fewer sets, and a painful lift replaced', async () => {
    const adjustments = await db().volumeAdjustment.findMany({
      where: { program: { userId } },
      select: { setDelta: true },
    })
    expect(new Set(adjustments.map((row) => Math.sign(row.setDelta)))).toEqual(new Set([1, -1]))

    const [painful] = await db().painfulLift.findMany({
      where: { sessionFeedback: { session: { userId } } },
    })
    const program = (await getActiveProgram(userId))!
    const planned = program.days.flatMap((day) => day.slots.map((slot) => slot.exercise.id))
    expect(painful).toBeDefined()
    expect(planned).not.toContain(painful!.exerciseId)
    expect(await db().program.count({ where: { userId, rootProgramId: { not: null } } })).toBe(1)
  })

  it('gets stronger on the main lifts', async () => {
    const program = (await getActiveProgram(userId))!
    const anchors = program.days
      .flatMap((day) => day.slots)
      .filter(({ role, exercise }) => role === 'ANCHOR' && exercise.equipment === 'BARBELL')
      .map((slot) => slot.exercise.id)
    const latest = await getPreviousPerformance(userId, anchors)
    const all = (await sessions()).flatMap((session) =>
      session.setLogs.map((set) => ({ ...set, at: session.startedAt.getTime() })),
    )

    const raised = anchors.filter((id) => {
      const first = all.find((set) => set.exerciseId === id)!
      return latest.get(id)!.sets[0]!.weight > first.weight
    })
    expect(raised.length).toBeGreaterThan(0)
  })
})

describe.skipIf(!hasDatabase).sequential('guest accounts', () => {
  const deleteGuests = () =>
    db().user.deleteMany({ where: { email: { endsWith: GUEST_EMAIL_DOMAIN } } })

  beforeEach(async () => {
    await Promise.all([deleteGuests(), deleteTestUsers()])
    auth.createUser.mockReset()
    auth.deleteUser.mockReset()
    auth.createUser.mockImplementation(async () => ({
      data: { user: { id: crypto.randomUUID() } },
      error: null,
    }))
    auth.deleteUser.mockResolvedValue({ error: null })
  })
  afterAll(async () => {
    await Promise.all([deleteGuests(), deleteTestUsers()])
  })

  const oldGuest = (id: string, hoursOld: number) =>
    db().user.create({
      data: {
        id,
        email: `${id}${GUEST_EMAIL_DOMAIN}`,
        displayName: 'Guest',
        createdAt: new Date(Date.now() - hoursOld * 60 * 60 * 1000),
      },
    })

  it('gives each visitor an ordinary account of their own', async () => {
    const first = await createGuest()
    const second = await createGuest()

    expect(first.email).not.toBe(second.email)
    expect(isGuestEmail(first.email)).toBe(true)
    const rows = await db().user.findMany({
      where: { email: { in: [first.email, second.email] } },
      include: { _count: { select: { sessions: true } } },
    })
    expect(rows.map((row) => row.role)).toEqual(['USER', 'USER'])
    expect(rows.every((row) => row._count.sessions > 20)).toBe(true)
  }, 30_000)

  it('leaves nothing behind when the sample training cannot be made', async () => {
    vi.spyOn(sessionsWrite, 'recordSets').mockRejectedValueOnce(new Error('down'))

    await expect(createGuest()).rejects.toThrow('down')
    expect(auth.deleteUser).toHaveBeenCalledOnce()
    expect(await db().user.count({ where: { email: { endsWith: GUEST_EMAIL_DOMAIN } } })).toBe(0)
  })

  it('deletes guests after a day, and nobody else', async () => {
    await oldGuest('guest-old', 25)
    await oldGuest('guest-new', 23)
    const member = await createTestUser('member')
    await db().user.update({ where: { id: member.id }, data: { createdAt: new Date(0) } })

    await deleteExpiredGuests()

    expect(auth.deleteUser.mock.calls).toEqual([['guest-old']])
    const left = await db().user.findMany({
      where: { id: { in: ['guest-old', 'guest-new', member.id] } },
      select: { id: true },
    })
    expect(left.map((row) => row.id).sort()).toEqual(['guest-new', member.id].sort())
  })

  it('tries again later when the sign-in could not be deleted', async () => {
    await oldGuest('guest-old', 25)
    auth.deleteUser.mockResolvedValueOnce({ error: { message: 'down' } })
    vi.spyOn(console, 'error').mockImplementationOnce(() => undefined)

    await deleteExpiredGuests()
    expect(await db().user.count({ where: { id: 'guest-old' } })).toBe(1)

    auth.deleteUser.mockResolvedValueOnce({ error: { message: 'gone', code: 'user_not_found' } })
    await deleteExpiredGuests()
    expect(await db().user.count({ where: { id: 'guest-old' } })).toBe(0)
  })
})
