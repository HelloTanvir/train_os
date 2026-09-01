import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SECONDARY_SET_FRACTION } from '@/lib/training/volume'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { db } from './client'
import { getActualVolume, getTrendPoints } from './insights'
import { finishSession, recordSets, startSession } from './sessions-write'

const hasDatabase = Boolean(process.env.DATABASE_URL)

let userId = ''
let exerciseId = ''

describe.skipIf(!hasDatabase).sequential('insight queries', () => {
  beforeAll(async () => {
    await deleteTestUsers()
    userId = (await createTestUser('insights')).id

    const programId = await giveUserAProgram(userId)
    const day = await db().programDay.findFirstOrThrow({
      where: { programId },
      orderBy: { dayIndex: 'asc' },
      include: { slots: { orderBy: { order: 'asc' } } },
    })
    const slot = day.slots[0]
    if (!slot) throw new Error('expected a slot')
    exerciseId = slot.exerciseId

    const sessionId = await startSession(userId, day.id, 1)
    await recordSets(userId, sessionId, [
      {
        clientId: crypto.randomUUID(),
        exerciseId: slot.exerciseId,
        programSlotId: slot.id,
        setNumber: 1,
        weight: 100,
        reps: 5,
        rir: 2,
        isWarmup: false,
        completedAt: new Date(),
      },
    ])
    await finishSession(userId, sessionId, { pump: 1, soreness: 1, jointPain: 0, workload: 1 })
  }, 60_000)

  afterAll(async () => {
    await deleteTestUsers()
  })

  /**
   * This query used to be raw SQL and threw on every user with a logged set: the exercise's
   * secondaryMuscles is an array of a custom enum, and the pg driver returned it as the
   * string `{TRICEPS,FRONT_DELT}`, which failed the schema meant to protect the page.
   */
  it('counts actual volume without tripping over an enum array', async () => {
    const actual = await getActualVolume(userId, 7)

    expect(actual.size).toBe(12)
    const total = [...actual.values()].reduce((sum, row) => sum + row.total, 0)
    expect(total).toBeGreaterThan(0)
  })

  it('counts a set fully for its target and half for what it assists', async () => {
    const exercise = await db().exercise.findUniqueOrThrow({ where: { id: exerciseId } })
    const actual = await getActualVolume(userId, 7)

    expect(actual.get(exercise.primaryMuscle as never)?.direct).toBe(1)
    for (const muscle of exercise.secondaryMuscles) {
      const row = actual.get(muscle as never)
      if (row) expect(row.fractional).toBe(SECONDARY_SET_FRACTION)
    }
  })

  it('ignores anything outside the window', async () => {
    const actual = await getActualVolume(userId, 0)
    expect([...actual.values()].reduce((sum, row) => sum + row.total, 0)).toBe(0)
  })

  it('returns one trend point per session', async () => {
    const trends = await getTrendPoints(userId, [exerciseId])
    const points = trends.get(exerciseId) ?? []

    expect(points).toHaveLength(1)
    expect(points[0]?.topSetE1rm).toBeGreaterThan(100)
    expect(points[0]?.averageRir).toBe(2)
  })

  it('has nothing to say about an exercise never performed', async () => {
    const other = await db().exercise.findFirstOrThrow({
      where: { id: { not: exerciseId }, isProgrammable: true },
    })
    expect((await getTrendPoints(userId, [other.id])).size).toBe(0)
  })
})
