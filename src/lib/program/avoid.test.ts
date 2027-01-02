import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db/client'
import {
  getAvoidedLifts,
  getLiftPreference,
  setAvoided,
  setLiftNote,
} from '@/lib/db/lift-preferences'
import { getActiveProgram, getPreviousBlock, getProgrammableCatalogue } from '@/lib/db/programs'
import { deleteAllTraining } from '@/lib/db/sessions-write'
import { fullCatalogue } from '@test/fixtures/catalogue'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { withoutLift } from './avoid'
import type { ComposedDay } from './compose'
import { DEFAULT_CONSTRAINTS } from './defaults'
import { allowLiftAction, avoidLiftAction, saveLiftNoteAction } from './lift-actions'

const caller = vi.hoisted(() => ({ id: '' }))
vi.mock('@/lib/auth/guards', () => ({ requireUser: async () => caller }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }))

const hasDatabase = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDatabase).sequential('a lift the user never wants', () => {
  const active = async () => (await getActiveProgram(caller.id))!
  const slots = async () => (await active()).days.flatMap((day) => day.slots)
  const anchor = async () => (await slots()).find((slot) => slot.role === 'ANCHOR')!

  beforeEach(async () => {
    caller.id = (await createTestUser('avoid-lift')).id
    await giveUserAProgram(caller.id)
  }, 60_000)

  afterAll(deleteTestUsers)

  it('leaves the plan, and a lift for the same muscle and movement takes the same sets', async () => {
    const before = await active()
    const slot = await anchor()
    const { planChange } = await avoidLiftAction(slot.exercise.id)

    const after = await active()
    expect(after.id).not.toBe(before.id)
    expect(after.rootProgramId).toBe(before.rootProgramId)
    expect((await slots()).some(({ exercise }) => exercise.id === slot.exercise.id)).toBe(false)
    const stand = (await slots()).find(({ exercise }) => planChange?.startsWith(exercise.name))
    expect(stand).toMatchObject({
      role: 'ANCHOR',
      targetSets: slot.targetSets,
      exercise: {
        primaryMuscle: slot.exercise.primaryMuscle,
        movementPattern: slot.exercise.movementPattern,
      },
    })
    expect(after.report?.notes[0]?.text).toContain(`You never want ${slot.exercise.name}`)

    // The version they trained under is untouched.
    const old = await db().programSlot.findMany({
      where: { programDay: { programId: before.id } },
      select: { exerciseId: true },
    })
    expect(old.some(({ exerciseId }) => exerciseId === slot.exercise.id)).toBe(true)
  })

  it('is not taken for a lift that hurt, even once it is allowed again', async () => {
    const { exercise } = await anchor()
    await avoidLiftAction(exercise.id)
    await allowLiftAction(exercise.id)
    const program = await active()
    expect(program.constraints.excludedExerciseIds).toEqual([])
    expect((await getPreviousBlock(caller.id, program)).painfulIds).toEqual([])
  })

  it('changes nothing in a plan that does not have it', async () => {
    const before = await active()
    const planned = new Set((await slots()).map(({ exercise }) => exercise.id))
    const other = (await getProgrammableCatalogue()).find(({ id }) => !planned.has(id))!
    expect(await avoidLiftAction(other.id)).toEqual({ planChange: null })
    expect((await active()).id).toBe(before.id)
    expect((await active()).constraints.excludedExerciseIds).toEqual([other.id])
  })

  it('outlives starting over, with its note, and belongs to one person', async () => {
    const { exercise } = await anchor()
    await setAvoided(caller.id, exercise.id, true)
    await saveLiftNoteAction(exercise.id, '  Seat 4  ')
    await deleteAllTraining(caller.id)

    expect(await getAvoidedLifts(caller.id)).toEqual([{ id: exercise.id, name: exercise.name }])
    expect(await getLiftPreference(caller.id, exercise.id)).toEqual({
      note: 'Seat 4',
      isAvoided: true,
    })
    const stranger = (await createTestUser('avoid-stranger')).id
    expect(await getLiftPreference(stranger, exercise.id)).toEqual({ note: null, isAvoided: false })

    await setLiftNote(caller.id, exercise.id, '')
    expect(await getLiftPreference(caller.id, exercise.id)).toEqual({ note: null, isAvoided: true })
  })

  it('takes the slot off when nothing else will do, but never empties a day', async () => {
    const program = await active()
    const { exercise } = await anchor()
    const days: ComposedDay[] = program.days.map((day) => ({ ...day, key: day.name }))
    const day = days.find((entry) => entry.slots.some((slot) => slot.exercise.id === exercise.id))!

    const without = withoutLift([day], exercise.id, [], new Set(), DEFAULT_CONSTRAINTS)
    expect(without).toMatchObject({ replacement: null, removed: true })
    expect(without.days[0]!.slots).toHaveLength(day.slots.length - 1)

    const only = { ...day, slots: day.slots.filter((slot) => slot.exercise.id === exercise.id) }
    expect(withoutLift([only], exercise.id, [], new Set(), DEFAULT_CONSTRAINTS)).toMatchObject({
      removed: false,
      days: [{ slots: [{ exercise: { id: exercise.id } }] }],
    })
  })
})

describe('a stand-in for a new lifter', () => {
  const library = fullCatalogue()
  const lift = (slug: string) => library.find((entry) => entry.slug === slug)!
  const unwanted = lift('lat-pulldown')
  const day: ComposedDay = {
    key: 'UPPER_A',
    name: 'Upper A',
    dayIndex: 0,
    slots: [
      {
        order: 0,
        exercise: unwanted,
        role: 'SECONDARY',
        targetSets: 3,
        repRangeLow: 8,
        repRangeHigh: 12,
        restSeconds: 120,
        supersetGroup: null,
        hasDropSet: false,
      },
    ],
  }
  const standIn = (candidates: typeof library) =>
    withoutLift([day], unwanted.id, candidates, new Set(['BODYWEIGHT', 'CABLE']), {
      ...DEFAULT_CONSTRAINTS,
      experience: 'BEGINNER',
    }).replacement?.slug

  it('is an easier lift where there is one, and a hard one where there is not', () => {
    const hard = lift('weighted-pull-up')
    const easier = { ...hard, id: 'z', slug: 'z-pulldown' }
    expect(standIn([hard, easier])).toBe('z-pulldown')
    expect(standIn([hard])).toBe('weighted-pull-up')
  })
})
