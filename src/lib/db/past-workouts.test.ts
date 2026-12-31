import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { nextScheduledSession, scheduleFor } from '@/lib/program/schedule'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { db } from './client'
import { correctSet, deleteWorkout, getWorkout, listWorkouts } from './past-workouts'
import { getActiveProgram, getNamedPainfulLifts, type StoredProgram } from './programs'
import { getPreviousPerformance, getProgramProgress } from './sessions'
import {
  cancelSession,
  deleteAllTraining,
  finishSession,
  recordSets,
  startSession,
  WorkoutGoneError,
} from './sessions-write'

const hasDatabase = Boolean(process.env.DATABASE_URL)
const HOUR_MS = 60 * 60 * 1000

describe.skipIf(!hasDatabase).sequential('workouts after the fact', () => {
  let userId = ''
  let program: StoredProgram

  const lift = (day = 0) => program.days[day]!.slots[0]!
  const set = (day: number, weight: number, setNumber = 1) => ({
    clientId: crypto.randomUUID(),
    exerciseId: lift(day).exercise.id,
    programSlotId: lift(day).id,
    setNumber,
    weight,
    reps: 5,
    rir: 2,
    isWarmup: false,
    completedAt: new Date(),
  })

  async function train(day: number, week = 1, { pain = false, weight = 100 } = {}) {
    const id = await startSession(userId, program.days[day]!.id, week)
    const logged = [set(day, weight), set(day, weight, 2)]
    await recordSets(userId, id, logged)
    await finishSession(
      userId,
      id,
      {
        pump: 0,
        soreness: 0,
        jointPain: pain ? 2 : 0,
        workload: 0,
        ...(pain && { painfulExerciseIds: [lift(day).exercise.id] }),
      },
      pain ? [] : [{ muscle: 'CHEST', setDelta: 2, reason: 'easy' }],
    )
    return { id, sets: logged }
  }

  const next = async () =>
    nextScheduledSession(scheduleFor(program, await getProgramProgress(userId, program.id)))
  const adjustments = () => db().volumeAdjustment.count({ where: { programId: program.id } })

  beforeEach(async () => {
    userId = (await createTestUser('past-workouts')).id
    await giveUserAProgram(userId)
    program = (await getActiveProgram(userId))!
  }, 60_000)

  afterAll(deleteTestUsers)

  it('lists finished workouts only, newest first', async () => {
    const first = await train(0)
    await db().session.update({
      where: { id: first.id },
      data: { startedAt: new Date(Date.now() - 24 * HOUR_MS) },
    })
    const second = await train(1)
    await startSession(userId, program.days[2]!.id, 1)

    expect(await listWorkouts(userId, 10)).toMatchObject([
      { id: second.id, dayName: program.days[1]!.name, sets: 2, lifts: 1 },
      { id: first.id },
    ])
  })

  it('corrects a set, and the next suggestion reads the corrected one', async () => {
    const { id, sets } = await train(0, 1, { weight: 1000 })
    const wrong = { sessionId: id, clientId: sets[0]!.clientId }
    expect(await correctSet(userId, wrong, { weight: 100, reps: 6, rir: 1 })).toBe(true)

    const exerciseId = lift().exercise.id
    const last = (await getPreviousPerformance(userId, [exerciseId])).get(exerciseId)
    expect(last?.sets[0]).toEqual({ setNumber: 1, weight: 100, reps: 6, rir: 1 })

    expect(await correctSet(userId, wrong, null)).toBe(true)
    expect(await correctSet(userId, wrong, null)).toBe(false)
    expect((await getWorkout(userId, id))?.lifts[0]?.sets).toHaveLength(1)
  })

  it('offers the last workout again once it is deleted, without its set changes', async () => {
    await train(0)
    const { id } = await train(1)
    expect(await adjustments()).toBe(2)
    expect((await getWorkout(userId, id))?.comesBack).toBe(true)

    await deleteWorkout(userId, id)
    expect(await next()).toMatchObject({ dayIndex: 1, weekIndex: 1 })
    expect(await adjustments()).toBe(1)
    expect(await db().setLog.count({ where: { sessionId: id } })).toBe(0)
  })

  it('does not bring back a day the block has moved past', async () => {
    const { id } = await train(0)
    await train(1)
    expect((await getWorkout(userId, id))?.comesBack).toBe(false)

    await deleteWorkout(userId, id)
    expect(await next()).toMatchObject({ dayIndex: 2, weekIndex: 1 })
  })

  it('keeps set changes a later workout was done with', async () => {
    const { id } = await train(0, 1)
    await train(0, 2)
    await deleteWorkout(userId, id)
    const weeks = await db().volumeAdjustment.findMany({
      where: { programId: program.id },
      orderBy: { weekIndex: 'asc' },
      select: { weekIndex: true },
    })
    expect(weeks).toEqual([{ weekIndex: 2 }, { weekIndex: 3 }])
  })

  it('stops avoiding a lift only that workout said hurt', async () => {
    const { id } = await train(0, 1, { pain: true })
    expect(await getNamedPainfulLifts(userId)).toEqual([lift().exercise.id])
    expect((await getWorkout(userId, id))?.namesPainfulLift).toBe(true)
    await deleteWorkout(userId, id)
    expect(await getNamedPainfulLifts(userId)).toEqual([])
  })

  it('cancels an open workout and frees its day', async () => {
    const id = await startSession(userId, program.days[0]!.id, 1)
    await recordSets(userId, id, [set(0, 100)])

    expect(await cancelSession(userId, id)).toBe(true)
    expect(await next()).toMatchObject({ dayIndex: 0, weekIndex: 1 })
    await expect(recordSets(userId, id, [set(0, 100)])).rejects.toThrow(WorkoutGoneError)
    expect(await startSession(userId, program.days[0]!.id, 1)).not.toBe(id)
  })

  it('does not cancel a workout that was finished meanwhile', async () => {
    const { id } = await train(0)
    expect(await cancelSession(userId, id)).toBe(false)
    expect(await getWorkout(userId, id)).not.toBeNull()
  })

  it('tells a late start of a cancelled workout from a new one under the same id', async () => {
    const day = program.days[0]!.id
    const phone = { sessionId: crypto.randomUUID(), startedAt: new Date(Date.now() - HOUR_MS) }
    await startSession(userId, day, 1, phone)
    await cancelSession(userId, phone.sessionId)

    await expect(startSession(userId, day, 1, phone)).rejects.toThrow(WorkoutGoneError)
    const again = { ...phone, startedAt: new Date(Date.now() + 1000) }
    expect(await startSession(userId, day, 1, again)).toBe(phone.sessionId)
    expect(await db().session.findMany({ where: { userId } })).toMatchObject([
      { status: 'IN_PROGRESS' },
    ])
  })

  it('starts over: every plan and workout goes, the account and imports stay', async () => {
    await train(0, 1, { pain: true })
    await giveUserAProgram(userId)
    await db().importedWorkout.create({
      data: { userId, title: 'Push', startedAt: new Date(Date.now() - HOUR_MS) },
    })

    await deleteAllTraining(userId)
    expect(await getActiveProgram(userId)).toBeNull()
    expect(await db().session.count({ where: { userId } })).toBe(0)
    expect(await getNamedPainfulLifts(userId)).toEqual([])
    expect(await db().importedWorkout.count({ where: { userId } })).toBe(1)
    expect(await db().user.count({ where: { id: userId } })).toBe(1)

    await giveUserAProgram(userId)
    expect((await getActiveProgram(userId))?.name).toMatch(/^Block 1 /)
  })

  it('leaves other people alone', async () => {
    const { id, sets } = await train(0)
    const open = await startSession(userId, program.days[1]!.id, 1)
    const stranger = (await createTestUser('past-workouts-stranger')).id

    const theirs = { sessionId: id, clientId: sets[0]!.clientId }
    expect(await correctSet(stranger, theirs, { weight: 1, reps: 1, rir: 0 })).toBe(false)
    expect(await getWorkout(stranger, id)).toBeNull()
    await deleteWorkout(stranger, id)
    await cancelSession(stranger, open)
    await deleteAllTraining(stranger)

    expect((await getWorkout(userId, id))?.lifts[0]?.sets).toMatchObject([
      { weight: 100 },
      { weight: 100 },
    ])
    expect(await db().session.findUnique({ where: { id: open } })).toMatchObject({
      status: 'IN_PROGRESS',
    })
  })
})
