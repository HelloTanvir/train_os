import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { db } from './client'
import { getActiveProgram, type StoredProgram } from './programs'
import { finishSession, recordSets, startSession } from './sessions-write'
import { getWorkoutResult } from './workout-result'

const hasDatabase = Boolean(process.env.DATABASE_URL)
const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS

describe.skipIf(!hasDatabase).sequential('what a workout came to', () => {
  let userId = ''
  let program: StoredProgram

  /** A finished workout of the first day, so many days ago. */
  async function train(
    daysAgo: number,
    week: number,
    sets: { weight: number; reps: number; isDropSet?: boolean }[],
    minutes = 50,
  ) {
    const startedAt = new Date(Date.now() - daysAgo * DAY_MS - DAY_MS / 2)
    const day = program.days[0]!
    const slot = day.slots[0]!
    const id = crypto.randomUUID()
    const endedAt = new Date(startedAt.getTime() + minutes * MINUTE_MS)
    await startSession(userId, day.id, week, { sessionId: id, startedAt, endedAt })
    await recordSets(
      userId,
      id,
      sets.map((set, index) => ({
        ...set,
        clientId: crypto.randomUUID(),
        exerciseId: slot.exercise.id,
        programSlotId: slot.id,
        setNumber: index + 1,
        rir: 2,
        isWarmup: false,
        completedAt: startedAt,
      })),
    )
    await finishSession(
      userId,
      id,
      { pump: 1, soreness: 1, jointPain: 0, workload: 1 },
      [],
      endedAt,
    )
    return id
  }

  beforeEach(async () => {
    userId = (await createTestUser('workout-result')).id
    await giveUserAProgram(userId)
    program = (await getActiveProgram(userId))!
  }, 60_000)

  afterAll(deleteTestUsers)

  it('adds up the sets, without the drop', async () => {
    const id = await train(0, 1, [
      { weight: 60, reps: 8 },
      { weight: 60, reps: 7 },
      { weight: 45, reps: 10, isDropSet: true },
    ])
    expect(await getWorkoutResult(userId, id)).toEqual({
      minutes: 50,
      sets: 2,
      reps: 15,
      lifted: 900,
      beaten: [],
    })
  })

  it('compares with the workout before it, not with a later one', async () => {
    await train(20, 1, [{ weight: 80, reps: 8 }])
    await train(10, 2, [{ weight: 60, reps: 8 }])
    const id = await train(5, 3, [{ weight: 62.5, reps: 8 }])
    await train(0, 4, [{ weight: 100, reps: 8 }])

    expect((await getWorkoutResult(userId, id))?.beaten).toMatchObject([
      { set: { weight: 62.5, reps: 8 }, was: { weight: 60, reps: 8 }, isBest: false },
    ])
  })

  it('does not call it progress to beat the easy week', async () => {
    await train(20, 5, [{ weight: 60, reps: 8 }])
    await train(10, 6, [{ weight: 50, reps: 5 }])
    const id = await train(0, 1, [{ weight: 60, reps: 8 }])
    expect((await getWorkoutResult(userId, id))?.beaten).toEqual([])
  })

  it('leaves the time out when the workout was left open', async () => {
    const id = await train(0, 1, [{ weight: 60, reps: 8 }], 400)
    expect((await getWorkoutResult(userId, id))?.minutes).toBeNull()
  })

  it('keeps to the user and to finished workouts', async () => {
    const id = await train(0, 1, [{ weight: 60, reps: 8 }])
    expect(await getWorkoutResult('someone-else', id)).toBeNull()

    await db().session.update({ where: { id }, data: { status: 'ABANDONED' } })
    expect(await getWorkoutResult(userId, id)).toBeNull()
  })
})
