import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { db } from './client'
import { getActiveProgram, type StoredProgram } from './programs'
import { getPreviousPerformance } from './sessions'
import { finishSession, recordSets, startSession } from './sessions-write'

const hasDatabase = Boolean(process.env.DATABASE_URL)
const CLEAN = { pump: 1, soreness: 1, jointPain: 0, workload: 1 }

let userId = ''
let program: StoredProgram

/** Trains one lift of the first day at a given weight, and finishes the session. */
async function train(
  slot: StoredProgram['days'][number]['slots'][number],
  { week, weight, painful = false }: { week: number; weight: number; painful?: boolean },
): Promise<void> {
  const sessionId = await startSession(userId, program.days[0]!.id, week)
  await recordSets(userId, sessionId, [
    {
      clientId: crypto.randomUUID(),
      exerciseId: slot.exercise.id,
      programSlotId: slot.id,
      setNumber: 1,
      weight,
      reps: 8,
      rir: 2,
      isWarmup: false,
      completedAt: new Date(),
    },
  ])
  await finishSession(
    userId,
    sessionId,
    painful ? { ...CLEAN, jointPain: 2, painfulExerciseIds: [slot.exercise.id] } : CLEAN,
  )
}

async function lastTime(exerciseId: string) {
  return (await getPreviousPerformance(userId, [exerciseId])).get(exerciseId)
}

describe.skipIf(!hasDatabase).sequential('what last time is judged by', () => {
  beforeEach(async () => {
    await deleteTestUsers()
    userId = (await createTestUser('previous')).id
    await giveUserAProgram(userId)
    program = (await getActiveProgram(userId))!
  }, 60_000)

  afterAll(deleteTestUsers)

  const anchor = () => program.days[0]!.slots.find((slot) => slot.role === 'ANCHOR')!

  it('passes over the deload for the last normal week', async () => {
    await train(anchor(), { week: 5, weight: 105 })
    await train(anchor(), { week: 6, weight: 60 })

    const last = await lastTime(anchor().exercise.id)
    expect(last?.sets.map((entry) => entry.weight)).toEqual([105])
    expect(last?.prescribedSets).toBe(anchor().targetSets)
  })

  it('uses the deload when the lift has no other history', async () => {
    await train(anchor(), { week: 6, weight: 60 })

    const last = await lastTime(anchor().exercise.id)
    expect(last?.sets.map((entry) => entry.weight)).toEqual([60])
    expect(last?.prescribedSets).toBe(Math.ceil(anchor().targetSets / 2))
  })

  it('counts the sets that session asked for, autoregulation included', async () => {
    const day = program.days[0]!
    const slot = day.slots.find((entry) => entry.role !== 'ANCHOR' && entry.targetSets > 2)!
    const sameMuscle = day.slots.filter(
      (entry) =>
        entry.role !== 'ANCHOR' && entry.exercise.primaryMuscle === slot.exercise.primaryMuscle,
    )
    await db().volumeAdjustment.create({
      data: {
        programId: program.id,
        programDayId: day.id,
        weekIndex: 2,
        muscle: slot.exercise.primaryMuscle,
        setDelta: -1,
        reason: 'test',
      },
    })
    for (const entry of sameMuscle) await train(entry, { week: 2, weight: 40 })

    const last = await getPreviousPerformance(
      userId,
      sameMuscle.map((entry) => entry.exercise.id),
    )
    const asked = [...last.values()].reduce((total, entry) => total + entry.prescribedSets, 0)
    const planned = sameMuscle.reduce((total, entry) => total + entry.targetSets, 0)
    expect(asked).toBe(planned - 1)
  })

  it('asks a stand-in for as many sets as the lift it replaced, and leaves that lift alone', async () => {
    await train(anchor(), { week: 1, weight: 100 })
    const standIn = await db().exercise.findFirstOrThrow({
      where: { slug: 'weighted-dip' },
      select: { id: true },
    })
    const swapped = { ...anchor(), exercise: { ...anchor().exercise, id: standIn.id } }
    await train(swapped, { week: 2, weight: 20 })

    const last = await lastTime(standIn.id)
    expect(last?.sets.map((entry) => entry.weight)).toEqual([20])
    expect(last?.prescribedSets).toBe(anchor().targetSets)

    const planned = await lastTime(anchor().exercise.id)
    expect(planned?.sets.map((entry) => entry.weight)).toEqual([100])
    expect(planned?.prescribedSets).toBe(anchor().targetSets)
  })

  it('remembers pain only from the last session', async () => {
    await train(anchor(), { week: 1, weight: 100, painful: true })
    expect((await lastTime(anchor().exercise.id))?.hurt).toBe(true)

    await train(anchor(), { week: 2, weight: 90 })
    expect((await lastTime(anchor().exercise.id))?.hurt).toBe(false)
  })

  it('remembers pain from a deload, although its sets are passed over', async () => {
    await train(anchor(), { week: 5, weight: 105 })
    await train(anchor(), { week: 6, weight: 105, painful: true })

    const last = await lastTime(anchor().exercise.id)
    expect(last?.sets.map((entry) => entry.weight)).toEqual([105])
    expect(last?.hurt).toBe(true)
  })

  it('remembers pain from a session where the lift was skipped because of it', async () => {
    await train(anchor(), { week: 1, weight: 100 })
    const sessionId = await startSession(userId, program.days[0]!.id, 2)
    await finishSession(userId, sessionId, {
      ...CLEAN,
      jointPain: 2,
      painfulExerciseIds: [anchor().exercise.id],
    })

    expect((await lastTime(anchor().exercise.id))?.hurt).toBe(true)
  })
})
