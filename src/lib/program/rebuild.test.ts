import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db/client'
import {
  getActiveProgram,
  getMuscleBudgets,
  getPreviousBlock,
  getProgrammableCatalogue,
  getRememberedLifts,
  type StoredProgram,
} from '@/lib/db/programs'
import { startSession } from '@/lib/db/sessions-write'
import { finishSessionAction } from '@/lib/session/actions'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { clearPainfulLiftAction, generateProgramAction, swapAccessoriesAction } from './actions'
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
function submit(previousProgramId: string, experience = DEFAULT_CONSTRAINTS.experience) {
  const form = new FormData()
  form.set('daysPerWeek', String(DEFAULT_CONSTRAINTS.daysPerWeek))
  form.set('sessionMinutes', String(DEFAULT_CONSTRAINTS.sessionMinutes))
  form.set('experience', experience)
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

  it('keeps a beginner on beginner targets when lifts are swapped mid-block', async () => {
    await expect(submit((await activeProgram()).id, 'BEGINNER')).rejects.toThrow(BUILT)
    const targets = async () =>
      (await activeProgram()).report!.ledger.rows.map(({ muscle, target }) => [muscle, target])
    const built = await activeProgram()
    const before = await targets()
    expect(before).toContainEqual(['CHEST', 9])

    expect(await swapAccessoriesAction()).toEqual({ error: null })
    expect(await targets()).toEqual(before)

    const day = (await activeProgram()).days[0]!
    const sessionId = await startSession(caller.id, day.id, 1)
    const pain = { pump: 1, soreness: 1, jointPain: 2, workload: 1 }
    expect(await finishSessionAction(sessionId, pain)).toEqual({ error: null })

    const after = await activeProgram()
    expect(slugs(after, true)).not.toEqual(slugs(built, true))
    expect(after.constraints.experience).toBe('BEGINNER')
    expect(await targets()).toEqual(before)
  })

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

  describe('a lift the user named', () => {
    const CURL = 'barbell-curl'
    const all = (program: StoredProgram) => [...slugs(program, true), ...slugs(program, false)]

    async function reportCurlPain(): Promise<string> {
      const day = (await activeProgram()).days[0]!
      const curl = day.slots.find((slot) => slot.exercise.slug === CURL)!
      const sessionId = await startSession(caller.id, day.id, 1)
      const result = await finishSessionAction(sessionId, {
        pump: 1,
        soreness: 1,
        jointPain: 2,
        workload: 1,
        painfulJoint: 'WRIST',
        painfulExerciseIds: [curl.exercise.id],
      })
      expect(result).toEqual({ error: null })
      return sessionId
    }

    it('stays out of the rest of this block and the ones after it, and the notes say so', async () => {
      await reportCurlPain()
      expect(all(await activeProgram())).not.toContain(CURL)

      await swapAccessoriesAction()
      expect(all(await activeProgram())).not.toContain(CURL)

      for (let block = 0; block < 3; block += 1) {
        await expect(submit((await activeProgram()).id)).rejects.toThrow(BUILT)
        const program = await activeProgram()
        expect(all(program)).not.toContain(CURL)
        expect(program.report?.notes.map((note) => note.text)).toContain(
          'Left out because they hurt: Barbell curl.',
        )
      }
    })

    it('is forgotten after 26 weeks, and only for the user who reported it', async () => {
      const sessionId = await reportCurlPain()
      const remembered = async (userId = caller.id) =>
        (await getPreviousBlock(userId, await activeProgram())).painfulIds.length
      const endedDaysAgo = (days: number) =>
        db().session.update({
          where: { id: sessionId },
          data: { endedAt: new Date(Date.now() - days * 24 * 60 * 60 * 1000) },
        })

      await endedDaysAgo(26 * 7 - 1)
      expect(await remembered()).toBe(1)
      expect(await remembered((await createTestUser('rebuild-stranger')).id)).toBe(0)

      await endedDaysAgo(26 * 7 + 1)
      expect(await remembered()).toBe(0)
    })

    it('is never offered as the gentler lift for something else', async () => {
      const dumbbell = await db().exercise.findUniqueOrThrow({
        where: { slug: 'dumbbell-biceps-curl' },
        select: { id: true },
      })
      const earlier = await db().session.create({
        data: {
          userId: caller.id,
          programDayId: (await activeProgram()).days[1]!.id,
          weekIndex: 1,
          status: 'COMPLETED',
          endedAt: new Date(),
          feedback: {
            create: {
              pump: 1,
              soreness: 1,
              jointPain: 2,
              workload: 1,
              painfulLifts: { create: { exerciseId: dumbbell.id } },
            },
          },
        },
      })
      expect(earlier.status).toBe('COMPLETED')

      await reportCurlPain()
      const after = all(await activeProgram())
      expect(after).not.toContain(CURL)
      expect(after).not.toContain('dumbbell-biceps-curl')
    })

    describe('and has cleared since', () => {
      const idOf = async (slug: string) =>
        (await db().exercise.findUniqueOrThrow({ where: { slug }, select: { id: true } })).id
      const avoided = async () =>
        (await getPreviousBlock(caller.id, await activeProgram())).painfulIds
      const remembered = async (userId = caller.id) =>
        (await getRememberedLifts(userId)).map(({ name }) => name)

      it('can be chosen again, without touching the running block or the report', async () => {
        await reportCurlPain()
        const running = await activeProgram()
        expect(await remembered()).toEqual(['Barbell curl'])

        await clearPainfulLiftAction(await idOf(CURL))
        expect(await remembered()).toEqual([])
        expect(await avoided()).toEqual([])
        expect(await activeProgram()).toEqual(running)
        expect(
          await db().painfulLift.count({
            where: { sessionFeedback: { session: { userId: caller.id } } },
          }),
        ).toBe(1)

        await expect(submit(running.id)).rejects.toThrow(BUILT)
        const notes = (await activeProgram()).report?.notes.map((note) => note.text) ?? []
        expect(notes.filter((text) => text.includes('because they hurt'))).toEqual([])
      })

      it('clears every report of the lift, and nobody else’s', async () => {
        await reportCurlPain()
        const rebuilder = caller.id
        const other = (await createTestUser('rebuild-other')).id
        await giveUserAProgram(other)
        caller.id = other
        await reportCurlPain()
        await clearPainfulLiftAction(await idOf(CURL))

        expect(await remembered(other)).toEqual([])
        expect(await remembered(rebuilder)).toEqual(['Barbell curl'])
      })

      it('stays cleared when the same finish is sent again, but not when it hurts again', async () => {
        const sessionId = await reportCurlPain()
        const curl = await idOf(CURL)
        await clearPainfulLiftAction(curl)

        const pain = { pump: 1, soreness: 1, jointPain: 2, workload: 1 }
        await finishSessionAction(sessionId, { ...pain, painfulExerciseIds: [curl] })
        expect(await remembered()).toEqual([])

        await db().session.create({
          data: {
            userId: caller.id,
            programDayId: (await activeProgram()).days[1]!.id,
            weekIndex: 1,
            status: 'COMPLETED',
            endedAt: new Date(),
            feedback: { create: { ...pain, painfulLifts: { create: { exerciseId: curl } } } },
          },
        })
        expect(await remembered()).toEqual(['Barbell curl'])
      })

      it('frees an anchor in the block it was swapped out of, until it is swapped again', async () => {
        const bench = await idOf('dumbbell-bench-press')
        const original = await activeProgram()
        const sessionId = await startSession(caller.id, original.days[0]!.id, 1)
        await finishSessionAction(sessionId, {
          pump: 1,
          soreness: 1,
          jointPain: 2,
          workload: 1,
          painfulJoint: 'SHOULDER',
          painfulExerciseIds: [bench],
        })
        expect(slugs(await activeProgram(), true)).not.toContain('dumbbell-bench-press')
        expect(await avoided()).toEqual([bench])

        await clearPainfulLiftAction(bench)
        expect(await avoided()).toEqual([])

        // As if it had come back to the block and gone again on a "Not sure", after the clearing.
        await db().program.update({
          where: { id: original.id },
          data: { archivedAt: new Date(Date.now() + 1000) },
        })
        expect(await avoided()).toEqual([bench])
      })
    })
  })
})
