import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db/client'
import { getActiveProgram } from '@/lib/db/programs'
import { finishSession, recordSets, skipDay, startSession } from '@/lib/db/sessions-write'
import { getProgramProgress, getVolumeAdjustments } from '@/lib/db/sessions'
import { applyVolumeAdjustments } from '@/lib/program/adjust'
import { autoregulate } from '@/lib/program/autoregulation'
import { nextScheduledSession } from '@/lib/program/schedule'
import type { BudgetedMuscle } from '@/lib/validation/domain'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'

const hasDatabase = Boolean(process.env.DATABASE_URL)

/**
 * The core journey, at the data layer: build a block, train a day, rate it, and see next
 * week change because of it. Auth is the only part not exercised here, because it needs a
 * Supabase project; everything the engine and the database do is covered.
 */
describe.skipIf(!hasDatabase).sequential('a block from start to adjustment', () => {
  let userId = ''

  beforeAll(async () => {
    await deleteTestUsers()
    userId = (await createTestUser('journey')).id
  }, 60_000)

  afterAll(async () => {
    await deleteTestUsers()
  })

  it('builds a block the user can start today', async () => {
    await giveUserAProgram(userId)
    const program = await getActiveProgram(userId)

    expect(program).not.toBeNull()
    expect(program?.days).toHaveLength(4)
    expect(program?.currentWeek).toBe(1)
    expect(program?.days.every((day) => day.slots.length > 0)).toBe(true)
    expect(program?.report?.ledger.rows).toHaveLength(12)
  })

  it('schedules the first day first', async () => {
    const program = await getActiveProgram(userId)
    const progress = await getProgramProgress(userId, program!.rootProgramId)

    const next = nextScheduledSession({
      days: program!.days.map((day) => ({ programDayId: day.id, dayIndex: day.dayIndex })),
      weeks: program!.weeks,
      currentWeek: program!.currentWeek,
      ...progress,
    })

    expect(next).toEqual({
      programDayId: program!.days[0]!.id,
      dayIndex: 0,
      weekIndex: 1,
    })
  })

  it('logs a full session and moves the schedule on', async () => {
    const program = await getActiveProgram(userId)
    const day = program!.days[0]!

    const sessionId = await startSession(userId, day.id, 1)
    await recordSets(
      userId,
      sessionId,
      day.slots.flatMap((slot) =>
        Array.from({ length: slot.targetSets }, (_, index) => ({
          clientId: crypto.randomUUID(),
          exerciseId: slot.exercise.id,
          programSlotId: slot.id,
          setNumber: index + 1,
          weight: 60,
          reps: slot.repRangeLow,
          rir: 2,
          isWarmup: false,
          completedAt: new Date(),
        })),
      ),
    )

    await finishSession(userId, sessionId, { pump: 0, soreness: 0, jointPain: 0, workload: 0 })

    const progress = await getProgramProgress(userId, program!.rootProgramId)
    const next = nextScheduledSession({
      days: program!.days.map((entry) => ({ programDayId: entry.id, dayIndex: entry.dayIndex })),
      weeks: program!.weeks,
      currentWeek: 1,
      ...progress,
    })

    expect(next?.programDayId).toBe(program!.days[1]!.id)
  })

  it('turns that feedback into more volume next week', async () => {
    const program = await getActiveProgram(userId)
    const day = program!.days[0]!

    const verdict = autoregulate({ pump: 0, soreness: 0, jointPain: 0, workload: 0 }, true)
    expect(verdict.setDelta).toBe(2)

    const muscles = [
      ...new Set(day.slots.map((slot) => slot.exercise.primaryMuscle as BudgetedMuscle)),
    ]

    await db().$transaction(
      muscles.map((muscle) =>
        db().volumeAdjustment.upsert({
          where: {
            programDayId_weekIndex_muscle: { programDayId: day.id, weekIndex: 2, muscle },
          },
          create: {
            programId: program!.id,
            programDayId: day.id,
            weekIndex: 2,
            muscle,
            setDelta: verdict.setDelta,
            reason: verdict.reasons.join(', '),
          },
          update: {},
        }),
      ),
    )

    const stored = await db().volumeAdjustment.findMany({ where: { programDayId: day.id } })
    expect(stored.length).toBe(muscles.length)
    expect(stored.every((row) => row.setDelta === 2)).toBe(true)
  })

  it('adjusts the week it was written for and no other', async () => {
    const program = await getActiveProgram(userId)
    const adjustmentsFor = (weekIndex: number) =>
      getVolumeAdjustments(userId, program!.rootProgramId, { dayIndex: 0, weekIndex })

    expect((await adjustmentsFor(2)).size).toBeGreaterThan(0)
    // Feedback adjusts the next occurrence. Each session writes a fresh one, so the frozen plan
    // is the baseline every week rather than something deltas ratchet away from.
    expect((await adjustmentsFor(3)).size).toBe(0)
  })

  it('applies those adjustments without touching the frozen plan', async () => {
    const program = await getActiveProgram(userId)
    const day = program!.days[0]!
    const adjustments = await db().volumeAdjustment.findMany({
      where: { programDayId: day.id, weekIndex: 2 },
    })

    const composed = {
      key: day.name,
      name: day.name,
      dayIndex: day.dayIndex,
      slots: day.slots.map((slot) => ({
        order: slot.order,
        exercise: slot.exercise,
        role: slot.role,
        targetSets: slot.targetSets,
        repRangeLow: slot.repRangeLow,
        repRangeHigh: slot.repRangeHigh,
        restSeconds: slot.restSeconds,
        supersetGroup: slot.supersetGroup,
      })),
    }

    const adjusted = applyVolumeAdjustments(
      composed,
      new Map(adjustments.map((row) => [row.muscle as BudgetedMuscle, row.setDelta])),
    )

    expect(adjusted.some((slot) => slot.targetSets > slot.plannedSets)).toBe(true)

    // The stored plan is untouched — the adaptation lives beside it, not on top of it.
    const reread = await getActiveProgram(userId)
    expect(reread!.days[0]!.slots.map((slot) => slot.targetSets)).toEqual(
      day.slots.map((slot) => slot.targetSets),
    )
  })

  it('drops a day only once when the user says to', async () => {
    const program = await getActiveProgram(userId)
    const day = program!.days[1]!

    await skipDay(userId, day.id, 1)
    await skipDay(userId, day.id, 1)

    const progress = await getProgramProgress(userId, program!.rootProgramId)
    expect(progress.skipped.filter((entry) => entry.dayIndex === day.dayIndex)).toHaveLength(1)

    const next = nextScheduledSession({
      days: program!.days.map((entry) => ({ programDayId: entry.id, dayIndex: entry.dayIndex })),
      weeks: program!.weeks,
      currentWeek: 1,
      ...progress,
    })
    expect(next?.programDayId).toBe(program!.days[2]!.id)
  })

  it('archives the old block when constraints change, and keeps the history', async () => {
    const before = await getActiveProgram(userId)
    const setsLogged = await db().setLog.count({ where: { session: { userId } } })

    await giveUserAProgram(userId, { daysPerWeek: 5, sessionMinutes: 90 })

    const after = await getActiveProgram(userId)
    expect(after!.id).not.toBe(before!.id)
    expect(after!.days).toHaveLength(5)

    const archived = await db().program.findUniqueOrThrow({ where: { id: before!.id } })
    expect(archived.status).toBe('ARCHIVED')
    expect(archived.archivedAt).not.toBeNull()

    // Every set ever logged is still there, still pointing at the plan it was performed under.
    expect(await db().setLog.count({ where: { session: { userId } } })).toBe(setsLogged)
    expect(await db().session.count({ where: { userId, status: 'COMPLETED' } })).toBeGreaterThan(0)
  })

  it('never lets a user hold two active blocks', async () => {
    expect(await db().program.count({ where: { userId, status: 'ACTIVE' } })).toBe(1)
  })

  it('rebuilds around new constraints', async () => {
    await giveUserAProgram(userId, {
      daysPerWeek: 3,
      availableEquipment: ['DUMBBELL', 'BODYWEIGHT'],
    })

    const program = await getActiveProgram(userId)
    const equipment = new Set(
      program!.days.flatMap((day) => day.slots.map((slot) => slot.exercise.equipment)),
    )

    expect(program!.days).toHaveLength(3)
    expect(equipment.has('BARBELL')).toBe(false)
    expect(equipment.has('MACHINE')).toBe(false)
  })
})

describe.skipIf(!hasDatabase).sequential('a block rewritten mid-way', () => {
  let midBlockUser = ''

  beforeAll(async () => {
    midBlockUser = (await createTestUser('midblock')).id
    await giveUserAProgram(midBlockUser)
  }, 60_000)

  /**
   * Rotating an accessory writes a new frozen program, and every ProgramDay gets a new id.
   * Progress used to be keyed on that id, so a user three days into week one would be walked
   * straight back to day one the moment they swapped a lift they were bored of.
   */
  it('remembers the sessions already finished this week', async () => {
    const before = await getActiveProgram(midBlockUser)
    const day = before!.days[0]!

    const sessionId = await startSession(midBlockUser, day.id, 1)
    await finishSession(midBlockUser, sessionId, {
      pump: 1,
      soreness: 1,
      jointPain: 0,
      workload: 1,
    })

    // Simulate the mid-block rewrite: a new frozen program carrying the lineage.
    await giveUserAProgram(midBlockUser, {}, before!.rootProgramId)

    const after = await getActiveProgram(midBlockUser)
    expect(after!.id).not.toBe(before!.id)
    expect(after!.rootProgramId).toBe(before!.rootProgramId)

    const progress = await getProgramProgress(midBlockUser, after!.rootProgramId)
    expect(progress.completed).toContainEqual({ dayIndex: 0, weekIndex: 1 })

    const next = nextScheduledSession({
      days: after!.days.map((entry) => ({ programDayId: entry.id, dayIndex: entry.dayIndex })),
      weeks: after!.weeks,
      currentWeek: 1,
      ...progress,
    })

    // Day one is done. The rewrite must not offer it again.
    expect(next?.dayIndex).toBe(1)
  }, 60_000)
})
