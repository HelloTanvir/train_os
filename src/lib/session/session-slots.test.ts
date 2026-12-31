import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/lib/db/client'
import { getActiveProgram, type StoredProgram } from '@/lib/db/programs'
import { finishSession, recordSets, startSession } from '@/lib/db/sessions-write'
import type { Constraints } from '@/lib/program/constraints'
import { effectiveDay } from '@/lib/program/effective'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { getSessionSlots } from './session-slots'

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
    expect(slot!.previous).toEqual([])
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
        },
      ],
    })
    expect(slot!.alternatives.at(-1)?.exerciseId).toBe(curlId)
    expect(slot!.logged).toHaveLength(1)
  })
})
