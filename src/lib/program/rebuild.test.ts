import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db/client'
import {
  getActiveProgram,
  getMuscleBudgets,
  getPreviousBlock,
  getProgrammableCatalogue,
  type StoredProgram,
} from '@/lib/db/programs'
import { startSession } from '@/lib/db/sessions-write'
import { finishSessionAction } from '@/lib/session/actions'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { generateProgramAction, swapAccessoriesAction } from './actions'
import { DEFAULT_CONSTRAINTS } from './defaults'
import { generateProgram } from './generate'

// The real actions against the real database; only the request around them is stubbed.
const caller = vi.hoisted(() => ({ id: '' }))
vi.mock('@/lib/auth/guards', () => ({ requireUser: async () => caller }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }))
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirected to ${path}`)
  },
}))

const hasDatabase = Boolean(process.env.DATABASE_URL)

async function activeProgram(): Promise<StoredProgram> {
  const program = await getActiveProgram(caller.id)
  if (!program) throw new Error('Expected an active program.')
  return program
}

/** Submits the form as the page would, having previewed against the given program. */
function submit(previousProgramId: string) {
  const form = new FormData()
  form.set('daysPerWeek', String(DEFAULT_CONSTRAINTS.daysPerWeek))
  form.set('sessionMinutes', String(DEFAULT_CONSTRAINTS.sessionMinutes))
  form.set('experience', DEFAULT_CONSTRAINTS.experience)
  for (const item of DEFAULT_CONSTRAINTS.availableEquipment) form.append('availableEquipment', item)
  form.set('previousProgramId', previousProgramId)
  return generateProgramAction({ error: null }, form)
}

const BUILT = 'redirected to /program'

function slugs(program: { days: StoredProgram['days'] }, isAnchor: boolean): string[] {
  return program.days.flatMap((day) =>
    day.slots
      .filter((slot) => (slot.role === 'ANCHOR') === isAnchor)
      .map((slot) => slot.exercise.slug),
  )
}

describe.skipIf(!hasDatabase).sequential('building the next block', () => {
  beforeEach(async () => {
    await deleteTestUsers()
    caller.id = (await createTestUser('rebuilder')).id
    await giveUserAProgram(caller.id)
  }, 60_000)

  afterAll(async () => {
    await deleteTestUsers()
  })

  it('keeps the anchors, rotates the accessories and leaves the old block as it was', async () => {
    const before = await activeProgram()
    await expect(submit(before.id)).rejects.toThrow(BUILT)
    const next = await activeProgram()

    expect(slugs(next, true)).toEqual(slugs(before, true))
    const old = new Set(slugs(before, false))
    const repeated = slugs(next, false).filter((slug) => old.has(slug))
    // The only lifts in their patterns that load back and side delts at long length.
    expect(repeated).toEqual(['weighted-pull-up', 'cable-lateral-raise'])

    // A new block, not a continuation of the old one.
    expect(next.rootProgramId).toBe(next.id)
    const archived = await db().program.findUniqueOrThrow({
      where: { id: before.id },
      include: { days: { include: { slots: true } } },
    })
    expect(archived.status).toBe('ARCHIVED')
    expect(
      archived.days
        .flatMap((day) => day.slots.map((slot) => `${slot.id}:${slot.exerciseId}`))
        .sort(),
    ).toEqual(
      before.days
        .flatMap((day) => day.slots.map((slot) => `${slot.id}:${slot.exercise.id}`))
        .sort(),
    )
  })

  it('saves exactly what the form previewed', async () => {
    const before = await activeProgram()
    const [catalogue, budgets] = await Promise.all([getProgrammableCatalogue(), getMuscleBudgets()])
    const preview = generateProgram({
      constraints: DEFAULT_CONSTRAINTS,
      catalogue,
      budgets,
      previous: await getPreviousBlock(caller.id, before),
    })

    await expect(submit(before.id)).rejects.toThrow(BUILT)

    const shape = (days: typeof preview.days | StoredProgram['days']) =>
      days.map((day) =>
        day.slots.map((slot) => [slot.exercise.id, slot.targetSets, slot.supersetGroup]),
      )
    expect(shape((await activeProgram()).days)).toEqual(shape(preview.days))
  })

  it('does not rotate twice when the form is sent twice', async () => {
    const before = await activeProgram()
    await expect(submit(before.id)).rejects.toThrow(BUILT)
    const next = await activeProgram()

    expect((await submit(before.id)).error).toContain('has changed')
    expect((await activeProgram()).id).toBe(next.id)
  })

  it('refuses a preview made before the block was changed elsewhere', async () => {
    const before = await activeProgram()
    await swapAccessoriesAction()
    const swapped = await activeProgram()

    expect((await submit(before.id)).error).toContain('has changed')
    expect((await submit('')).error).toContain('has changed')
    expect((await activeProgram()).id).toBe(swapped.id)
  })

  it('builds a first block when there is nothing to replace', async () => {
    const engineDefault = slugs(await activeProgram(), false)
    await db().program.deleteMany({ where: { userId: caller.id } })

    await expect(submit('')).rejects.toThrow(BUILT)
    expect(slugs(await activeProgram(), false)).toEqual(engineDefault)
  })

  /** The default block benches on its first day, so sore shoulders cost it that lift. */
  async function reportShoulderPain(): Promise<void> {
    const sessionId = await startSession(caller.id, (await activeProgram()).days[0]!.id, 1)
    await finishSessionAction(sessionId, {
      pump: 0,
      soreness: 0,
      jointPain: 2,
      workload: 0,
      painfulJoint: 'SHOULDER',
    })
  }

  it('does not bring back an anchor that was swapped for joint pain', async () => {
    const original = await activeProgram()
    await reportShoulderPain()
    const swapped = await activeProgram()
    expect(slugs(swapped, true)).not.toEqual(slugs(original, true))

    await expect(submit(swapped.id)).rejects.toThrow(BUILT)
    const next = await activeProgram()
    expect(slugs(next, true)).toEqual(slugs(swapped, true))
    expect([...slugs(next, true), ...slugs(next, false)]).not.toContain('dumbbell-bench-press')
  })

  it('does not bring it back as an accessory in the same block either', async () => {
    const original = await activeProgram()
    expect(slugs(original, true)).toContain('dumbbell-bench-press')
    await reportShoulderPain()

    expect(await swapAccessoriesAction()).toEqual({ error: null })
    const rotated = await activeProgram()
    expect([...slugs(rotated, true), ...slugs(rotated, false)]).not.toContain(
      'dumbbell-bench-press',
    )
  })
})
