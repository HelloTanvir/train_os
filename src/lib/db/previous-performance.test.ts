import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import type { Joint } from '@/lib/validation/domain'
import { db } from './client'
import { getActiveProgram, type StoredProgram } from './programs'
import { getPersonalBests, getPreviousPerformance } from './sessions'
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

  it('leaves out a drop set, for last time and for records', async () => {
    const slot = anchor()
    const sessionId = await startSession(userId, program.days[0]!.id, 3)
    const set = {
      exerciseId: slot.exercise.id,
      programSlotId: slot.id,
      reps: 8,
      rir: 2,
      isWarmup: false,
      completedAt: new Date(),
    }
    await recordSets(userId, sessionId, [
      { ...set, clientId: crypto.randomUUID(), setNumber: 1, weight: 100 },
      { ...set, clientId: crypto.randomUUID(), setNumber: 2, weight: 120, isDropSet: true },
    ])
    await finishSession(userId, sessionId, CLEAN)

    expect((await lastTime(slot.exercise.id))?.sets).toMatchObject([{ weight: 100 }])
    const bests = await getPersonalBests(userId, [slot.exercise.id])
    expect(bests.get(slot.exercise.id)?.weight).toBe(100)
  })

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

  /** Moves every workout so far into the past. */
  const daysPass = (days: number) =>
    db().$executeRaw`
      UPDATE "Session" SET "startedAt" = "startedAt" - ${days} * interval '1 day'
      WHERE "userId" = ${userId}
    `

  it('knows how long the user was away since a lift was done', async () => {
    const [first, second] = program.days[0]!.slots
    await train(first!, { week: 1, weight: 100 })
    await daysPass(21)
    expect((await lastTime(first!.exercise.id))?.daysAway).toBe(21)

    // The break still counts for the first lift until it is done again, and not for the second.
    await train(second!, { week: 2, weight: 60 })
    await daysPass(2)
    expect((await lastTime(first!.exercise.id))?.daysAway).toBe(21)
    expect((await lastTime(second!.exercise.id))?.daysAway).toBe(2)
  })

  it('does not count time a lift was left out while training went on', async () => {
    const [first, second] = program.days[0]!.slots
    await train(first!, { week: 1, weight: 100 })
    for (const week of [2, 3, 4]) {
      await daysPass(7)
      await train(second!, { week, weight: 60 })
    }
    expect((await lastTime(first!.exercise.id))?.daysAway).toBe(7)
  })

  it('remembers pain only from the last session', async () => {
    await train(anchor(), { week: 1, weight: 100, painful: true })
    expect((await lastTime(anchor().exercise.id))?.pain).toBe('NAMED')

    await train(anchor(), { week: 2, weight: 90 })
    expect((await lastTime(anchor().exercise.id))?.pain).toBeNull()
  })

  it('remembers pain from a deload, although its sets are passed over', async () => {
    await train(anchor(), { week: 5, weight: 105 })
    await train(anchor(), { week: 6, weight: 105, painful: true })

    const last = await lastTime(anchor().exercise.id)
    expect(last?.sets.map((entry) => entry.weight)).toEqual([105])
    expect(last?.pain).toBe('NAMED')
  })

  it('remembers pain from a session where the lift was skipped because of it', async () => {
    await train(anchor(), { week: 1, weight: 100 })
    const sessionId = await startSession(userId, program.days[0]!.id, 2)
    await finishSession(userId, sessionId, {
      ...CLEAN,
      jointPain: 2,
      painfulExerciseIds: [anchor().exercise.id],
    })

    expect((await lastTime(anchor().exercise.id))?.pain).toBe('NAMED')
  })

  describe('when the user is not sure which lift hurt', () => {
    type Slot = StoredProgram['days'][number]['slots'][number]
    const lift = (slug: string) => program.days[0]!.slots.find((s) => s.exercise.slug === slug)!

    /** One session of several lifts, each optionally done as another, ending in unplaced pain. */
    async function trainWithPain(
      slots: readonly Slot[],
      painfulJoint: Joint | null,
      week = 1,
    ): Promise<void> {
      const sessionId = await startSession(userId, program.days[0]!.id, week)
      await recordSets(
        userId,
        sessionId,
        slots.map((slot) => ({
          clientId: crypto.randomUUID(),
          exerciseId: slot.exercise.id,
          programSlotId: slot.id,
          setNumber: 1,
          weight: 40,
          reps: 8,
          rir: 2,
          isWarmup: false,
          completedAt: new Date(),
        })),
      )
      await finishSession(userId, sessionId, { ...CLEAN, jointPain: 2, painfulJoint })
    }

    const painOf = async (slot: Slot) => (await lastTime(slot.exercise.id))?.pain

    it('suspects the lifts that load the joint, accessories included, and clears the rest', async () => {
      const slots = program.days[0]!.slots
      await trainWithPain(slots, 'WRIST')

      const loads = await db().exercise.findMany({
        where: { id: { in: slots.map((slot) => slot.exercise.id) } },
        select: { id: true, wristLoad: true },
      })
      const expected = new Map(
        loads.map(({ id, wristLoad }) => [id, wristLoad === 1 ? null : 'POSSIBLE']),
      )
      expect(new Set(expected.values())).toEqual(new Set([null, 'POSSIBLE']))
      for (const slot of slots) expect(await painOf(slot)).toBe(expected.get(slot.exercise.id))
    })

    it('suspects every lift of the session when the joint is not known either', async () => {
      const slots = program.days[0]!.slots
      await trainWithPain(slots, null)
      for (const slot of slots) expect(await painOf(slot)).toBe('POSSIBLE')
    })

    it('suspects a lift nobody has scored', async () => {
      const { id, wristLoad } = await db().exercise.findUniqueOrThrow({
        where: { id: lift('barbell-row').exercise.id },
      })
      await db().exercise.update({ where: { id }, data: { wristLoad: null } })
      try {
        await trainWithPain([lift('barbell-row')], 'WRIST')
        expect(await painOf(lift('barbell-row'))).toBe('POSSIBLE')
      } finally {
        await db().exercise.update({ where: { id }, data: { wristLoad } })
      }
    })

    it('lets go once the lift is trained without pain', async () => {
      await trainWithPain([anchor()], null)
      await train(anchor(), { week: 2, weight: 40 })
      expect(await painOf(anchor())).toBeNull()
    })

    it('clears the other lifts when one is named', async () => {
      const [first, second] = program.days[0]!.slots
      const sessionId = await startSession(userId, program.days[0]!.id, 1)
      const set = { setNumber: 1, weight: 40, reps: 8, rir: 2, isWarmup: false }
      await recordSets(
        userId,
        sessionId,
        [first!, second!].map((slot) => ({
          ...set,
          clientId: crypto.randomUUID(),
          exerciseId: slot.exercise.id,
          programSlotId: slot.id,
          completedAt: new Date(),
        })),
      )
      await finishSession(userId, sessionId, {
        ...CLEAN,
        jointPain: 2,
        painfulExerciseIds: [first!.exercise.id],
      })
      expect(await painOf(first!)).toBe('NAMED')
      expect(await painOf(second!)).toBeNull()
    })

    it('suspects a stand-in, not the planned lift it replaced', async () => {
      await train(anchor(), { week: 1, weight: 40 })
      const dip = await db().exercise.findFirstOrThrow({ where: { slug: 'weighted-dip' } })
      const standIn = { ...anchor(), exercise: { ...anchor().exercise, id: dip.id } }
      await trainWithPain([standIn], null, 2)

      expect(await painOf(standIn)).toBe('POSSIBLE')
      expect(await painOf(anchor())).toBeNull()
    })
  })
})
