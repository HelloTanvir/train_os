import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { estimateOneRepMax } from '@/lib/training/e1rm'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { db } from './client'
import { getPersonalBests, getPreviousPerformance } from './sessions'
import { finishSession, recordSets, startSession } from './sessions-write'

const hasDatabase = Boolean(process.env.DATABASE_URL)

let userId = ''
let exerciseId = ''
let programDayId = ''
let slotId = ''

const setInput = (overrides: Partial<Parameters<typeof recordSets>[2][number]> = {}) => ({
  clientId: crypto.randomUUID(),
  exerciseId,
  programSlotId: slotId,
  setNumber: 1,
  weight: 100,
  reps: 5,
  rir: 2,
  isWarmup: false,
  completedAt: new Date(),
  ...overrides,
})

describe.skipIf(!hasDatabase).sequential('the training log', () => {
  beforeAll(async () => {
    await deleteTestUsers()
    const user = await createTestUser('logger')
    userId = user.id

    const programId = await giveUserAProgram(userId)
    const day = await db().programDay.findFirstOrThrow({
      where: { programId },
      orderBy: { dayIndex: 'asc' },
      include: { slots: { orderBy: { order: 'asc' } } },
    })

    programDayId = day.id
    slotId = day.slots[0]?.id ?? ''
    exerciseId = day.slots[0]?.exerciseId ?? ''
  }, 60_000)

  afterAll(async () => {
    await deleteTestUsers()
  })

  it('opens a session and hands the same one back on a second start', async () => {
    const first = await startSession(userId, programDayId, 1)
    const second = await startSession(userId, programDayId, 1)

    expect(second).toBe(first)
    expect(await db().session.count({ where: { userId, status: 'IN_PROGRESS' } })).toBe(1)
  })

  it('records sets', async () => {
    const sessionId = await startSession(userId, programDayId, 1)
    await recordSets(userId, sessionId, [setInput(), setInput({ setNumber: 2, weight: 102.5 })])

    expect(await db().setLog.count({ where: { sessionId } })).toBe(2)
  })

  it('replays the same set twice without duplicating it', async () => {
    const sessionId = await startSession(userId, programDayId, 1)
    const before = await db().setLog.count({ where: { sessionId } })
    const entry = setInput({ setNumber: 3, weight: 105 })

    await recordSets(userId, sessionId, [entry])
    await recordSets(userId, sessionId, [entry])
    await recordSets(userId, sessionId, [entry, entry])

    expect(await db().setLog.count({ where: { sessionId } })).toBe(before + 1)
  })

  it('treats a repeated clientId as a correction, not a second set', async () => {
    const sessionId = await startSession(userId, programDayId, 1)
    const entry = setInput({ setNumber: 4, weight: 90 })

    await recordSets(userId, sessionId, [entry])
    await recordSets(userId, sessionId, [{ ...entry, weight: 95 }])

    const row = await db().setLog.findFirstOrThrow({
      where: { sessionId, clientId: entry.clientId },
    })
    expect(row.weight).toBe(95)
  })

  it('refuses to write into someone else’s session', async () => {
    const sessionId = await startSession(userId, programDayId, 1)
    const stranger = await createTestUser('stranger')

    await expect(recordSets(stranger.id, sessionId, [setInput()])).rejects.toThrow(
      /does not belong to you/,
    )
  })

  it('finishes the session with its feedback attached', async () => {
    const sessionId = await startSession(userId, programDayId, 1)
    await finishSession(userId, sessionId, { pump: 0, soreness: 1, jointPain: 0, workload: 1 })

    const session = await db().session.findUniqueOrThrow({
      where: { id: sessionId },
      include: { feedback: true },
    })

    expect(session.status).toBe('COMPLETED')
    expect(session.endedAt).not.toBeNull()
    expect(session.feedback?.pump).toBe(0)
  })

  it('offers the last completed session as the ghost values', async () => {
    const previous = await getPreviousPerformance(userId, [exerciseId])
    const sets = previous.get(exerciseId) ?? []

    expect(sets.length).toBeGreaterThan(0)
    expect(sets.map((set) => set.setNumber)).toEqual([...sets.map((s) => s.setNumber)].sort())
  })

  it('finds the best set ever, and agrees with the formula the app uses', async () => {
    const bests = await getPersonalBests(userId, [exerciseId])
    const best = bests.get(exerciseId)
    expect(best).toBeDefined()

    const everySet = await db().setLog.findMany({
      where: { exerciseId, session: { userId, status: 'COMPLETED' }, isWarmup: false },
      select: { weight: true, reps: true, rir: true },
    })

    const bestInJs = everySet.reduce((champion, candidate) =>
      estimateOneRepMax(candidate) > estimateOneRepMax(champion) ? candidate : champion,
    )

    expect(estimateOneRepMax(best!)).toBeCloseTo(estimateOneRepMax(bestInJs), 6)
  })

  it('has nothing to say about an exercise never performed', async () => {
    const other = await db().exercise.findFirstOrThrow({
      where: { id: { not: exerciseId }, isProgrammable: true },
      select: { id: true },
    })

    expect((await getPreviousPerformance(userId, [other.id])).size).toBe(0)
    expect((await getPersonalBests(userId, [other.id])).size).toBe(0)
  })
})
