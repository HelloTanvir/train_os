import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/lib/db/client'
import { getActiveProgram, type StoredProgram } from '@/lib/db/programs'
import { finishSession, recordSets, startSession } from '@/lib/db/sessions-write'
import type { Constraints } from '@/lib/program/constraints'
import { effectiveDay } from '@/lib/program/effective'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { extraSlotId } from './extra-lifts'
import { findJointPainSwap, swapPainfulLifts } from './joint-pain-swap'
import { getExtraSlot, getLiftOptions, getSessionSlots } from './session-slots'
import { slotToday } from './use-session-log'

const hasDatabase = Boolean(process.env.DATABASE_URL)
const CLEAN = { pump: 1, soreness: 1, jointPain: 0, workload: 1 }

let user: Awaited<ReturnType<typeof createTestUser>>
let program: StoredProgram

/** The first day of the default block, whose first slot is a flat dumbbell press. */
async function firstDay({
  constraints = {},
  logged = [],
}: {
  constraints?: Partial<Constraints>
  logged?: Parameters<typeof getSessionSlots>[1]['logged']
} = {}) {
  return getSessionSlots(user, {
    slots: effectiveDay(program.days[0]!, 2).slots,
    weekIndex: 2,
    constraints: { ...program.constraints, ...constraints },
    logged,
  })
}

const names = (slot: { alternatives: { name: string }[] } | undefined) =>
  slot?.alternatives.map((lift) => lift.name)

async function idOf(slug: string): Promise<string> {
  return (await db().exercise.findFirstOrThrow({ where: { slug }, select: { id: true } })).id
}

/** Does the first slot as another lift in week one. */
async function doInstead(exerciseId: string, painful = false): Promise<void> {
  const sessionId = await startSession(user.id, program.days[0]!.id, 1)
  await recordSets(user.id, sessionId, [
    {
      clientId: crypto.randomUUID(),
      exerciseId,
      programSlotId: program.days[0]!.slots[0]!.id,
      setNumber: 1,
      weight: 40,
      reps: 8,
      rir: 2,
      isWarmup: false,
      completedAt: new Date(),
    },
  ])
  await finishSession(
    user.id,
    sessionId,
    painful ? { ...CLEAN, jointPain: 2, painfulExerciseIds: [exerciseId] } : CLEAN,
  )
}

describe.skipIf(!hasDatabase).sequential('the lifts offered for one day', () => {
  beforeEach(async () => {
    await deleteTestUsers()
    user = await createTestUser('slots')
    await giveUserAProgram(user.id)
    program = (await getActiveProgram(user.id))!
  }, 60_000)

  afterAll(deleteTestUsers)

  it('lists a lift added by hand after the planned ones, with its sets and history', async () => {
    const planned = await firstDay()
    const added = await idOf('barbell-back-squat')
    const row = { exerciseId: added, programSlotId: null, setNumber: 1, reps: 10, rir: 2 }
    const sessionId = await startSession(user.id, program.days[0]!.id, 1)
    await recordSets(
      user.id,
      sessionId,
      [1, 2].map((setNumber) => ({
        ...row,
        clientId: crypto.randomUUID(),
        setNumber,
        weight: 60,
        isWarmup: false,
        completedAt: new Date(),
      })),
    )
    await finishSession(user.id, sessionId, CLEAN)

    const slots = await firstDay({
      logged: [{ ...row, clientId: 'one', weight: 62.5, isDropSet: false }],
    })
    expect(slots.slice(0, -1)).toEqual(planned)
    expect(slots.at(-1)).toMatchObject({
      slotId: extraSlotId(added),
      exerciseId: added,
      targetSets: 3,
      alternatives: [],
      logged: [{ weight: 62.5 }],
      previous: [{ weight: 60 }, { weight: 60 }],
      // Two of the usual three sets, so nothing is earned yet.
      progression: { action: 'HOLD' },
    })
    expect(await getExtraSlot(user, added, 2, program.constraints)).toMatchObject({
      slotId: extraSlotId(added),
      previous: [{ weight: 60 }, { weight: 60 }],
      logged: [],
    })
    expect(await getExtraSlot(user, 'nothing', 2, program.constraints)).toBeNull()
  })

  it('does not offer to add a lift that hurts or that the user never wants', async () => {
    const [hurts, unwanted] = await Promise.all(['weighted-dip', 'barbell-back-squat'].map(idOf))
    const ids = async (excludedExerciseIds: string[]) =>
      (await getLiftOptions(user.id, { ...program.constraints, excludedExerciseIds })).map(
        (lift) => lift.id,
      )
    expect(await ids([])).toEqual(expect.arrayContaining([hurts, unwanted]))

    await doInstead(hurts!, true)
    const offered = await ids([unwanted!])
    expect(offered).not.toContain(hurts)
    expect(offered).not.toContain(unwanted)
  })

  it('brings a demonstration for the planned lift and for the hand-written ones offered', async () => {
    const [slot] = await firstDay()
    expect(slot?.guide.demonstration?.url).toMatch(/^\/demonstrations\/dumbbell-bench-press\.svg/)
    expect(slot?.alternatives[0]?.guide.demonstration?.url).toMatch(
      /^\/demonstrations\/barbell-bench-press\.svg/,
    )
  })

  it('offers every lift of the default day something it does not already have', async () => {
    const slots = await firstDay()
    const planned = new Set(slots.map((slot) => slot.exerciseId))

    expect(names(slots[0])?.slice(0, 3)).toEqual([
      'Barbell bench press',
      'Machine chest press',
      'Weighted dip',
    ])
    for (const slot of slots) {
      expect(slot.alternatives.length, slot.name).toBeGreaterThan(0)
      expect(slot.alternatives.some((lift) => planned.has(lift.exerciseId))).toBe(false)
    }
  })

  it('leaves out lifts that hurt, lifts the user excluded and equipment they lack', async () => {
    await doInstead(await idOf('weighted-dip'), true)
    const [slot] = await firstDay({
      constraints: {
        excludedExerciseIds: [await idOf('barbell-bench-press')],
        availableEquipment: ['BARBELL', 'BODYWEIGHT'],
      },
    })

    expect(names(slot)).not.toContain('Weighted dip')
    expect(names(slot)).not.toContain('Barbell bench press')
    expect(
      slot!.alternatives.every((lift) => ['BARBELL', 'BODYWEIGHT'].includes(lift.equipment)),
    ).toBe(true)
  })

  it('asks for usual reps of a stand-in for a heavy main lift', async () => {
    await deleteTestUsers()
    user = await createTestUser('slots')
    await giveUserAProgram(user.id, { plan: 'MAIN_LIFTS' })
    program = (await getActiveProgram(user.id))!

    const [squat] = await firstDay()
    expect(squat).toMatchObject({ repRangeLow: 3, repRangeHigh: 5 })
    expect(squat!.alternatives.length).toBeGreaterThan(0)
    for (const lift of squat!.alternatives) {
      expect(lift, lift.name).toMatchObject({ repRangeLow: 5, repRangeHigh: 8 })
    }
    const stoodIn = slotToday(squat!, {
      slotId: squat!.slotId,
      exerciseId: squat!.alternatives[0]!.exerciseId,
      sets: [],
    })
    expect(stoodIn).toMatchObject({ repRangeLow: 5, repRangeHigh: 8 })
  })

  it('swaps a heavy main lift that hurt for a gentler one, in its usual reps', async () => {
    await deleteTestUsers()
    user = await createTestUser('slots')
    await giveUserAProgram(user.id, { plan: 'MAIN_LIFTS' })
    const before = (await getActiveProgram(user.id))!
    const squatId = before.days[0]!.slots[0]!.exercise.id
    const swap = (await findJointPainSwap(user.id, {
      rootProgramId: before.rootProgramId,
      dayIndex: 0,
      weekIndex: 1,
      exerciseIds: [squatId],
    }))!

    expect(await swapPainfulLifts(user.id, swap, 'KNEE', [squatId], [])).toBe(true)
    const [main] = (await getActiveProgram(user.id))!.days[0]!.slots
    expect(main!.exercise.id).not.toBe(squatId)
    expect(main).toMatchObject({ role: 'ANCHOR', repRangeLow: 5, repRangeHigh: 8 })
  })

  it('gives a stand-in its own history, and does not raise it for one set of several', async () => {
    const pressId = await idOf('machine-chest-press')
    await doInstead(pressId)

    const [slot] = await firstDay()
    const press = slot!.alternatives.find((lift) => lift.exerciseId === pressId)
    expect(press).toMatchObject({
      previous: [{ weight: 40 }],
      personalBest: { weight: 40 },
      progression: { action: 'HOLD' },
      suggestedWeight: undefined,
    })
    expect(press?.history?.map((session) => session.sets)).toEqual([
      [{ weight: 40, reps: 8, isDropSet: false }],
    ])
    expect(slot!.previous).toEqual([])
    expect(slot!.history).toEqual([])
    expect(slot!.progression).toBeNull()
  })

  it('starts a stand-in from imported history when Ledger has none', async () => {
    const pressId = await idOf('machine-chest-press')
    await db().importedWorkout.create({
      data: {
        userId: user.id,
        title: 'Push',
        startedAt: new Date(Date.now() - 7 * 86_400_000),
        sets: {
          create: {
            exerciseId: pressId,
            liftName: 'Chest press',
            position: 0,
            weight: 60,
            reps: 8,
            isWarmup: false,
          },
        },
      },
    })
    const [slot] = await firstDay()
    const press = slot!.alternatives.find((lift) => lift.exerciseId === pressId)
    expect(press?.previous).toEqual([])
    expect(press?.suggestedWeight).toBeGreaterThan(0)
    expect(slot!.suggestedWeight).toBeUndefined()
  })

  it('keeps a lift already logged in the slot, whatever the list says now', async () => {
    const curlId = await idOf('barbell-curl')
    const [slot] = await firstDay({
      logged: [
        {
          clientId: crypto.randomUUID(),
          exerciseId: curlId,
          programSlotId: program.days[0]!.slots[0]!.id,
          setNumber: 1,
          weight: 30,
          reps: 8,
          rir: 2,
          isDropSet: false,
        },
      ],
    })
    expect(slot!.alternatives.at(-1)?.exerciseId).toBe(curlId)
    expect(slot!.logged).toHaveLength(1)
  })
})
