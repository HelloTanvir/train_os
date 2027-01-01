import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { constraintsSchema } from '@/lib/program/constraints'
import { getSessionSlots } from '@/lib/session/session-slots'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { db } from './client'
import { deleteGymWeights, getGymWeights, saveGymWeights } from './gym'
import { getActiveProgram } from './programs'
import { finishSession, recordSets, startSession } from './sessions-write'

const hasDatabase = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDatabase).sequential('the weights a gym has', () => {
  let user: Awaited<ReturnType<typeof createTestUser>>

  beforeEach(async () => {
    user = await createTestUser('gym')
  })
  afterAll(deleteTestUsers)

  it('keeps one list per unit, and forgets only the one asked for', async () => {
    const kilos = { dumbbells: [10, 12], plates: [20, 5] }
    const pounds = { dumbbells: [25], plates: [45] }
    await saveGymWeights(user.id, 'KG', { dumbbells: [1], plates: [10] })
    await saveGymWeights(user.id, 'KG', kilos)
    await saveGymWeights(user.id, 'LB', pounds)
    expect(await getGymWeights(user.id, 'KG')).toEqual(kilos)

    await deleteGymWeights(user.id, 'KG')
    expect(await getGymWeights(user.id, 'KG')).toBeNull()
    expect(await getGymWeights(user.id, 'LB')).toEqual(pounds)
  })

  it.each([
    ['a dumbbell of nothing', [0], [20]],
    ['a dumbbell nobody could lift', [501], [20]],
    ['no plates', [10], []],
    ['a negative plate', [10], [-5]],
    [
      'more dumbbells than a rack holds',
      Array.from({ length: 101 }, (_, index) => index + 1),
      [20],
    ],
  ])('has the database refuse %s', async (_case, dumbbells, plates) => {
    await expect(saveGymWeights(user.id, 'KG', { dumbbells, plates })).rejects.toThrow()
  })

  it('has the database refuse a gap in a list', async () => {
    await expect(
      db()
        .$executeRaw`INSERT INTO "GymEquipment" VALUES (${user.id}, 'KG', ARRAY[10, NULL]::float8[], ARRAY[20]::float8[])`,
    ).rejects.toThrow()
  })

  it('decides what the next workout suggests', async () => {
    await giveUserAProgram(user.id)
    const program = (await getActiveProgram(user.id))!
    const day = program.days[0]!
    const slot = day.slots.find((entry) => entry.exercise.equipment === 'BARBELL')!
    const sessionId = await startSession(user.id, day.id, 1)
    await recordSets(
      user.id,
      sessionId,
      Array.from({ length: slot.targetSets }, (_, index) => ({
        clientId: crypto.randomUUID(),
        exerciseId: slot.exercise.id,
        programSlotId: slot.id,
        setNumber: index + 1,
        weight: 40,
        reps: slot.repRangeHigh,
        rir: 2,
        isWarmup: false,
        completedAt: new Date(),
      })),
    )
    await finishSession(user.id, sessionId, { pump: 1, soreness: 1, jointPain: 0, workload: 1 }, [])

    const suggested = async () => {
      const [view] = await getSessionSlots(user, {
        slots: [{ ...slot, plannedSets: slot.targetSets, effectiveSets: slot.targetSets }],
        weekIndex: 2,
        constraints: constraintsSchema.parse(program.constraints),
        logged: [],
      })
      return view
    }

    expect(await suggested()).toMatchObject({ gym: null, suggestedWeight: 42.5 })

    const gym = { dumbbells: [], plates: [20, 10] }
    await saveGymWeights(user.id, 'KG', gym)
    const waiting = await suggested()
    // The next one these plates make is 60.
    expect(waiting).toMatchObject({ gym, suggestedReps: slot.repRangeHigh + 1 })
    expect(waiting?.suggestedWeight).toBeUndefined()
    expect(waiting?.progression?.reason).toContain('60 kg')
  })
})
