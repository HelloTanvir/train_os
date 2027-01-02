import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SECONDARY_SET_FRACTION } from '@/lib/training/volume'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { deleteBodyWeight, getBodyWeights, saveBodyWeight } from './body-weight'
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
      // Everything below counts one set, so a drop that slipped through would show.
      {
        clientId: crypto.randomUUID(),
        exerciseId: slot.exerciseId,
        programSlotId: slot.id,
        setNumber: 2,
        weight: 75,
        reps: 7,
        rir: 0,
        isWarmup: false,
        isDropSet: true,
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
    // Week 1 asks for three reps left.
    expect(points[0]?.plannedRir).toBe(3)
  })

  it('counts body weight as it was then, only for lifts that move the body', async () => {
    const day = (offset: number) =>
      new Date(Date.now() + offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const e1rm = async (bodyWeightIds: string[]) =>
      (await getTrendPoints(userId, [exerciseId], bodyWeightIds)).get(exerciseId)?.[0]?.topSetE1rm
    const factor = 1 + (5 + 2) / 30

    expect(await e1rm([exerciseId])).toBeCloseTo(100 * factor)

    // Only a later one is known, then an older one, then one closer to the day.
    await saveBodyWeight(userId, { date: day(1), weight: 90 })
    expect(await e1rm([exerciseId])).toBeCloseTo(190 * factor)
    await saveBodyWeight(userId, { date: day(-30), weight: 70 })
    expect(await e1rm([exerciseId])).toBeCloseTo(170 * factor)
    await saveBodyWeight(userId, { date: day(-2), weight: 78 })
    await saveBodyWeight(userId, { date: day(-2), weight: 80 })
    expect(await e1rm([exerciseId])).toBeCloseTo(180 * factor)
    expect(await e1rm([])).toBeCloseTo(100 * factor)

    const entries = await getBodyWeights(userId)
    expect(entries.map((entry) => entry.weight)).toEqual([90, 80, 70])
    const other = (await createTestUser('insights-other')).id
    await deleteBodyWeight(other, entries[0]!.id)
    expect(await getBodyWeights(userId)).toHaveLength(3)
    await deleteBodyWeight(userId, entries[0]!.id)
    expect(await getBodyWeights(userId)).toHaveLength(2)
  })

  it('has nothing to say about an exercise never performed', async () => {
    const other = await db().exercise.findFirstOrThrow({
      where: { id: { not: exerciseId }, isProgrammable: true },
    })
    expect((await getTrendPoints(userId, [other.id])).size).toBe(0)
  })
})
