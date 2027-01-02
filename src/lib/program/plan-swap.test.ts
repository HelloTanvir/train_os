import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db/client'
import { getActiveProgram, getLiftChoices, getPreviousBlock } from '@/lib/db/programs'
import { recordSets, startSession } from '@/lib/db/sessions-write'
import { finishSessionAction } from '@/lib/session/actions'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { fullCatalogue } from '@test/fixtures/catalogue'
import type { ComposedDay, ComposedSlot } from './compose'
import { DEFAULT_CONSTRAINTS } from './defaults'
import { generateProgram } from './generate'
import { swapInPlanAction } from './lift-actions'
import { planSwapOptions, swapInPlan } from './plan-swap'
import { DEFAULT_MUSCLE_BUDGETS } from './budget'

const caller = vi.hoisted(() => ({ id: '' }))
vi.mock('@/lib/auth/guards', () => ({ requireUser: async () => caller }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }))

const equipment = new Set(DEFAULT_CONSTRAINTS.availableEquipment)
const isMain = (slot: { role: string }) => slot.role === 'ANCHOR'
const has = (day: ComposedDay, id: string) => day.slots.some(({ exercise }) => exercise.id === id)

describe('swapping a lift for the rest of a plan', () => {
  const catalogue = fullCatalogue()
  const [day] = generateProgram({
    constraints: DEFAULT_CONSTRAINTS,
    catalogue,
    budgets: DEFAULT_MUSCLE_BUDGETS,
  }).days as [ComposedDay]
  const main = day.slots.find(isMain) as ComposedSlot
  const [to] = planSwapOptions([day], main.exercise.id, catalogue, equipment)
  const swap = (days: ComposedDay[]) =>
    swapInPlan(days, main.exercise.id, to!, equipment, DEFAULT_CONSTRAINTS)

  it('offers lifts for the same muscle and movement that the plan does not have', () => {
    const options = planSwapOptions([day], main.exercise.id, catalogue, equipment)
    expect(options.length).toBeGreaterThan(0)
    for (const lift of options) {
      expect(lift.primaryMuscle).toBe(main.exercise.primaryMuscle)
      expect(lift.movementPattern).toBe(main.exercise.movementPattern)
      expect(has(day, lift.id)).toBe(false)
    }
    expect(planSwapOptions([day], 'not planned', catalogue, equipment)).toEqual([])
  })

  it('changes every day that has the lift, and nothing but the lift', () => {
    const days = swap([day, { ...day, dayIndex: 1 }])!
    for (const changed of days) {
      expect(has(changed, main.exercise.id)).toBe(false)
      expect(changed.slots).toHaveLength(day.slots.length)
      expect(changed.slots.find(({ exercise }) => exercise.id === to!.id)).toMatchObject({
        role: main.role,
        targetSets: main.targetSets,
        repRangeLow: main.repRangeLow,
        restSeconds: main.restSeconds,
      })
    }
    expect(has(day, main.exercise.id)).toBe(true)
  })

  it('never puts a lift in a day twice', () => {
    const both = { ...day, slots: [...day.slots, { ...main, exercise: to! }] }
    expect(swap([both])).toBeNull()
    expect(swap([both, day])?.[0]).toEqual(both)
  })

  it('refuses a lift that trains something else', () => {
    const other = catalogue.find((lift) => lift.primaryMuscle !== main.exercise.primaryMuscle)!
    expect(swapInPlan([day], main.exercise.id, other, equipment, DEFAULT_CONSTRAINTS)).toBeNull()
  })
})

describe.skipIf(!process.env.DATABASE_URL).sequential('swapInPlanAction', () => {
  const active = async () => (await getActiveProgram(caller.id))!
  const planned = async () => (await active()).days.flatMap((day) => day.slots)

  /** A main lift in the plan, and one that could take its place. */
  async function pair() {
    const program = await active()
    const from = program.days.flatMap((day) => day.slots).find(isMain)!.exercise
    const { candidates } = await getLiftChoices(caller.id, program)
    const days = program.days.map((day) => ({ ...day, key: day.name }))
    const options = planSwapOptions(days, from.id, candidates, equipment)
    // The most tiring one, so that there is a gentler lift to go to when it hurts.
    const [to] = options.toSorted((a, b) => b.fatigueCost - a.fatigueCost)
    return { from, to: to! }
  }

  beforeEach(async () => {
    caller.id = (await createTestUser('plan-swap')).id
    await giveUserAProgram(caller.id)
  }, 60_000)

  afterAll(deleteTestUsers)

  it('writes a new version and leaves the old one alone', async () => {
    const before = await active()
    const { from, to } = await pair()
    expect(await swapInPlanAction(from.id, to.id)).toEqual({ error: null })

    const after = await active()
    expect(after.id).not.toBe(before.id)
    expect(after.rootProgramId).toBe(before.rootProgramId)
    expect(after.report?.notes[0]?.text).toContain(`You swapped ${from.name} for ${to.name}`)
    const ids = (await planned()).map(({ exercise }) => exercise.id)
    expect(ids).toContain(to.id)
    expect(ids).not.toContain(from.id)
    const old = { exerciseId: from.id, programDay: { programId: before.id } }
    expect(await db().programSlot.count({ where: old })).toBeGreaterThan(0)
  })

  it('does not take the old lift for one that hurt, so it can be swapped back', async () => {
    const { from, to } = await pair()
    await swapInPlanAction(from.id, to.id)
    expect((await getPreviousBlock(caller.id, await active())).painfulIds).toEqual([])
    expect(await swapInPlanAction(to.id, from.id)).toEqual({ error: null })
    expect((await planned()).some(({ exercise }) => exercise.id === from.id)).toBe(true)
  })

  it('changes nothing for a lift that left the plan or one that does not fit', async () => {
    const { from, to } = await pair()
    const before = (await active()).id
    const other = (await planned()).find(
      ({ exercise }) => exercise.primaryMuscle !== from.primaryMuscle,
    )!.exercise
    expect((await swapInPlanAction(from.id, other.id)).error).toMatch(/does not fit/)
    expect((await swapInPlanAction(to.id, from.id)).error).toMatch(/not in your plan/)
    expect((await active()).id).toBe(before)
  })

  it('takes the new lift out again when it hurts in the workout it was swapped in', async () => {
    const { from, to } = await pair()
    const day = (await active()).days.find(({ slots }) =>
      slots.some(({ exercise }) => exercise.id === from.id),
    )!
    const slot = day.slots.find(({ exercise }) => exercise.id === from.id)!
    const sessionId = await startSession(caller.id, day.id, 1)
    await swapInPlanAction(from.id, to.id)
    await recordSets(caller.id, sessionId, [
      {
        clientId: crypto.randomUUID(),
        exerciseId: to.id,
        programSlotId: slot.id,
        setNumber: 1,
        weight: 20,
        reps: slot.repRangeLow,
        rir: 2,
        isWarmup: false,
        completedAt: new Date(),
      },
    ])
    const { error } = await finishSessionAction(sessionId, {
      pump: 1,
      soreness: 1,
      jointPain: 2,
      workload: 1,
      painfulExerciseIds: [to.id],
    })
    expect(error).toBeNull()
    const now = (await active()).days[day.dayIndex]!
    expect(now.slots.some(({ exercise }) => exercise.id === to.id)).toBe(false)
  })
})
