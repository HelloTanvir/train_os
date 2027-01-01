import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db/client'
import { getActiveProgram, type StoredProgram } from '@/lib/db/programs'
import { getVolumeAdjustments } from '@/lib/db/sessions'
import { recordSets, startSession } from '@/lib/db/sessions-write'
import { swapAccessoriesAction } from '@/lib/program/actions'
import { effectiveDay, effectiveSetCount } from '@/lib/program/effective'
import { JOINT_ANSWERS, type JointAnswer } from '@/lib/validation/domain'
import type { SessionFeedbackInput } from '@/lib/validation/session'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { finishSessionAction } from './actions'
import { findJointPainSwap, type SessionPosition } from './joint-pain-swap'

// The real actions against the real database; only the request around them is stubbed.
const caller = vi.hoisted(() => ({ id: '' }))
vi.mock('@/lib/auth/guards', () => ({ requireUser: async () => caller }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }))

const hasDatabase = Boolean(process.env.DATABASE_URL)

const EASY: SessionFeedbackInput = { pump: 0, soreness: 0, jointPain: 0, workload: 0 }
const PAIN: SessionFeedbackInput = { ...EASY, jointPain: 2 }

async function activeProgram(): Promise<StoredProgram> {
  const program = await getActiveProgram(caller.id)
  if (!program) throw new Error('Expected an active program.')
  return program
}

async function openSession(dayIndex: number, weekIndex = 1): Promise<string> {
  const program = await activeProgram()
  return startSession(caller.id, program.days[dayIndex]!.id, weekIndex)
}

/** Opens a day and does what it asks for, all of it unless told how many sets of each lift. */
async function trainDay(
  dayIndex: number,
  setsOf: (slot: StoredProgram['days'][number]['slots'][number]) => number = (slot) =>
    slot.targetSets,
): Promise<string> {
  const sessionId = await openSession(dayIndex)
  await recordSets(
    caller.id,
    sessionId,
    (await activeProgram()).days[dayIndex]!.slots.flatMap((slot) =>
      Array.from({ length: setsOf(slot) }, (_, index) => ({
        clientId: crypto.randomUUID(),
        exerciseId: slot.exercise.id,
        programSlotId: slot.id,
        setNumber: index + 1,
        weight: 40,
        reps: slot.repRangeLow,
        rir: 2,
        isWarmup: false,
        completedAt: new Date(),
      })),
    ),
  )
  return sessionId
}

async function finish(sessionId: string, feedback: SessionFeedbackInput): Promise<void> {
  expect(await finishSessionAction(sessionId, feedback)).toEqual({ error: null })
}

async function adjustmentsFor(dayIndex: number) {
  const { rootProgramId } = await activeProgram()
  return getVolumeAdjustments(caller.id, rootProgramId, { dayIndex, weekIndex: 2 })
}

/** What Today would ask for in week two, against what the frozen plan says. */
async function weekTwoSets(dayIndex: number) {
  const day = (await activeProgram()).days[dayIndex]!
  return {
    planned: day.slots.reduce((total, slot) => total + slot.targetSets, 0),
    effective: effectiveSetCount(effectiveDay(day, 2, await adjustmentsFor(dayIndex))),
  }
}

/** A session on the active program's day, as the swap looks it up. */
async function position(dayIndex: number, weekIndex = 1): Promise<SessionPosition> {
  const { rootProgramId, days } = await activeProgram()
  const exerciseIds = days[dayIndex]!.slots.map((slot) => slot.exercise.id)
  return { rootProgramId, dayIndex, weekIndex, exerciseIds }
}

/** The anchors the finish sheet says the day will have after a joint-pain report. */
async function promisedAnchorIds(
  dayIndex: number,
  joint: JointAnswer = 'UNSURE',
): Promise<string[]> {
  const swap = await findJointPainSwap(caller.id, await position(dayIndex))
  return swap!.plans[joint].guessed.map(({ from, to }) => (to ?? from).id)
}

function anchorIds(program: StoredProgram, dayIndex: number): string[] {
  return program.days[dayIndex]!.slots.filter((slot) => slot.role === 'ANCHOR').map(
    (slot) => slot.exercise.id,
  )
}

async function anchorSlugs(dayIndex: number): Promise<string[]> {
  const day = (await activeProgram()).days[dayIndex]!
  return day.slots.filter((slot) => slot.role === 'ANCHOR').map((slot) => slot.exercise.slug)
}

describe.skipIf(!hasDatabase).sequential('earned set changes across a swap', () => {
  beforeEach(async () => {
    await deleteTestUsers()
    caller.id = (await createTestUser('swapper')).id
    await giveUserAProgram(caller.id)
  }, 60_000)

  afterAll(async () => {
    await deleteTestUsers()
  })

  it('keeps them when the accessories are swapped', async () => {
    await finish(await trainDay(0), EASY)
    const before = await activeProgram()
    const earned = await adjustmentsFor(0)
    expect(earned.size).toBeGreaterThan(0)

    expect(await swapAccessoriesAction()).toEqual({ error: null })

    expect((await activeProgram()).id).not.toBe(before.id)
    expect(await adjustmentsFor(0)).toEqual(earned)
    const sets = await weekTwoSets(0)
    expect(sets.effective).toBeGreaterThan(sets.planned)
  })

  it('keeps the other days’ changes when joint pain swaps an anchor, and holds the sore day', async () => {
    await finish(await trainDay(0), EASY)
    const before = await activeProgram()
    const earned = await adjustmentsFor(0)
    const planBefore = await db().programSlot.findMany({
      where: { programDay: { programId: before.id } },
      orderBy: { id: 'asc' },
    })

    await finish(await openSession(1), PAIN)

    const after = await activeProgram()
    expect(anchorIds(after, 1)).not.toEqual(anchorIds(before, 1))
    expect(await adjustmentsFor(0)).toEqual(earned)
    expect((await weekTwoSets(0)).effective).toBeGreaterThan((await weekTwoSets(0)).planned)
    expect((await adjustmentsFor(1)).size).toBe(0)

    // The program that was replaced is still exactly the one those sessions were done under.
    const planAfter = await db().programSlot.findMany({
      where: { programDay: { programId: before.id } },
      orderBy: { id: 'asc' },
    })
    expect(planAfter).toEqual(planBefore)
  })

  it('counts a session that was open while the accessories were swapped', async () => {
    const sessionId = await trainDay(0)
    await swapAccessoriesAction()
    await finish(sessionId, EASY)

    const sets = await weekTwoSets(0)
    expect(sets.effective).toBeGreaterThan(sets.planned)
  })

  it('adds no sets after a workout with some left out, however easy it felt', async () => {
    await finish(await trainDay(0, (slot) => Math.min(slot.targetSets, 2)), EASY)
    expect((await adjustmentsFor(0)).size).toBe(0)
  })

  it('cuts sets only from the muscles that were trained', async () => {
    const [main] = (await activeProgram()).days[0]!.slots
    await finish(await trainDay(0, (slot) => (slot.id === main!.id ? 4 : 0)), {
      ...EASY,
      pump: 1,
      soreness: 1,
      workload: 2,
    })
    expect(await adjustmentsFor(0)).toEqual(new Map([[main!.exercise.primaryMuscle, -1]]))
  })

  it('swaps the anchor for pain in a session opened before an accessory swap', async () => {
    const sessionId = await openSession(1)
    await swapAccessoriesAction()
    const before = await activeProgram()

    await finish(sessionId, PAIN)

    expect(anchorIds(await activeProgram(), 1)).not.toEqual(anchorIds(before, 1))
  })

  it('lets joint pain withdraw sets the same session had already added', async () => {
    const sessionId = await trainDay(0)
    await finish(sessionId, EASY)
    expect((await adjustmentsFor(0)).size).toBeGreaterThan(0)

    await finish(sessionId, PAIN)

    expect((await adjustmentsFor(0)).size).toBe(0)
  })

  it('does not bring supersets back for somebody who turned them off', async () => {
    await giveUserAProgram(caller.id, { supersets: false })
    const before = anchorIds(await activeProgram(), 0)
    await finish(await openSession(0), PAIN)

    const after = await activeProgram()
    expect(anchorIds(after, 0)).not.toEqual(before)
    expect(after.constraints.supersets).toBe(false)
    expect(after.days.flatMap((day) => day.slots).every((slot) => !slot.supersetGroup)).toBe(true)
  })

  it('does not swap twice when a joint-pain finish is retried', async () => {
    // Upper A: its barbell row still has a gentler lift to fall to after the first swap.
    const sessionId = await openSession(0)
    await finish(sessionId, PAIN)
    const swapped = await activeProgram()

    await finish(sessionId, PAIN)

    expect((await activeProgram()).id).toBe(swapped.id)
  })

  it('steps down again when the replacement hurts too', async () => {
    expect(await anchorSlugs(0)).toEqual(['dumbbell-bench-press', 'barbell-row'])

    await finish(await openSession(0), PAIN)
    expect(await anchorSlugs(0)).toEqual(['machine-chest-press', 'single-arm-dumbbell-row'])

    await finish(await openSession(0, 2), PAIN)
    expect(await anchorSlugs(0)).toEqual(['machine-chest-press', 'chest-supported-row'])
  })

  it('steps a barbell squat down to a hack squat, not a bodyweight one', async () => {
    expect(await anchorSlugs(1)).toEqual(['barbell-back-squat'])
    await finish(await openSession(1), PAIN)
    expect(await anchorSlugs(1)).toEqual(['hack-squat'])
  })

  it('does to every day exactly what the finish sheet said it would', async () => {
    for (const { dayIndex } of (await activeProgram()).days) {
      const promised = await promisedAnchorIds(dayIndex)
      await finish(await openSession(dayIndex), PAIN)
      expect(anchorIds(await activeProgram(), dayIndex)).toEqual(promised)
    }
  })

  it('does what the sheet said for every joint, and keeps lifts the joint has no part in', async () => {
    for (const joint of JOINT_ANSWERS) {
      await giveUserAProgram(caller.id)
      const promised = await promisedAnchorIds(0, joint)
      const painfulJoint = joint === 'UNSURE' ? null : joint
      await finish(await openSession(0), { ...PAIN, painfulJoint })
      expect({ joint, anchors: anchorIds(await activeProgram(), 0) }).toEqual({
        joint,
        anchors: promised,
      })
    }
  })

  it('swaps the press but not the row for a sore shoulder, and only once when retried', async () => {
    const sessionId = await openSession(0)
    await finish(sessionId, { ...PAIN, painfulJoint: 'SHOULDER' })
    expect(await anchorSlugs(0)).toEqual(['machine-chest-press', 'barbell-row'])

    const swapped = await activeProgram()
    await finish(sessionId, { ...PAIN, painfulJoint: 'SHOULDER' })
    expect((await activeProgram()).id).toBe(swapped.id)
  })

  it('forgets the joint when the answer is changed to no pain', async () => {
    const sessionId = await openSession(3)
    const saved = () => db().sessionFeedback.findUniqueOrThrow({ where: { sessionId } })

    await finish(sessionId, { ...PAIN, painfulJoint: 'HIP' })
    expect((await saved()).painfulJoint).toBe('HIP')

    await finish(sessionId, EASY)
    expect((await saved()).painfulJoint).toBeNull()
  })

  it('refuses a joint without real pain, in the action and in the database', async () => {
    const sessionId = await openSession(0)
    const { error } = await finishSessionAction(sessionId, { ...EASY, painfulJoint: 'KNEE' })
    expect(error).not.toBeNull()

    await finish(sessionId, EASY)
    await expect(
      db().sessionFeedback.update({ where: { sessionId }, data: { painfulJoint: 'KNEE' } }),
    ).rejects.toThrow('SessionFeedback_joint_needs_pain')
  })

  describe('naming the lift that hurt', () => {
    const slugsOf = async (dayIndex: number) =>
      (await activeProgram()).days[dayIndex]!.slots.map((slot) => slot.exercise.slug)
    const idOf = async (dayIndex: number, slug: string) =>
      (await activeProgram()).days[dayIndex]!.slots.find((slot) => slot.exercise.slug === slug)!
        .exercise.id
    const named = (sessionId: string) =>
      db().painfulLift.findMany({
        where: { sessionFeedback: { sessionId } },
        select: { exercise: { select: { slug: true } } },
      })

    it('swaps an accessory and leaves every other lift alone', async () => {
      const before = await slugsOf(0)
      expect(before).toContain('barbell-curl')
      const original = await activeProgram()
      const painfulExerciseIds = [await idOf(0, 'barbell-curl')]

      const sessionId = await openSession(0)
      await finish(sessionId, { ...PAIN, painfulJoint: 'WRIST', painfulExerciseIds })

      expect(await slugsOf(0)).toEqual(
        before.map((slug) => (slug === 'barbell-curl' ? 'dumbbell-biceps-curl' : slug)),
      )
      expect(await named(sessionId)).toEqual([{ exercise: { slug: 'barbell-curl' } }])

      const swapped = await activeProgram()
      expect(swapped.rootProgramId).toBe(original.rootProgramId)
      expect(swapped.days.map((day) => day.slots.map((slot) => slot.targetSets))).toEqual(
        original.days.map((day) => day.slots.map((slot) => slot.targetSets)),
      )
      expect(swapped.report?.notes[0]?.text).toContain(
        'wrist pain, so Barbell curl was swapped for Dumbbell curl',
      )
    })

    it('does to every lift what the finish sheet said it would, for every joint', async () => {
      for (const joint of JOINT_ANSWERS) {
        await giveUserAProgram(caller.id)
        const swap = await findJointPainSwap(caller.id, await position(0))
        const promised = swap!.plans[joint].named.map(({ from, to }) => (to ?? from).slug)
        const { exerciseIds } = await position(0)

        await finish(await openSession(0), {
          ...PAIN,
          painfulJoint: joint === 'UNSURE' ? null : joint,
          painfulExerciseIds: [...exerciseIds],
        })
        expect({ joint, slugs: await slugsOf(0) }).toEqual({ joint, slugs: promised })
      }
    })

    it('does not step down twice when the finish is retried', async () => {
      const sessionId = await openSession(0)
      const feedback = {
        ...PAIN,
        painfulJoint: 'ELBOW' as const,
        painfulExerciseIds: [await idOf(0, 'barbell-row')],
      }
      await finish(sessionId, feedback)
      const swapped = await activeProgram()
      expect(await slugsOf(0)).toContain('single-arm-dumbbell-row')

      await finish(sessionId, feedback)
      expect((await activeProgram()).id).toBe(swapped.id)
      expect(await named(sessionId)).toHaveLength(1)
    })

    it('forgets the lift when the answer changes to no pain', async () => {
      const sessionId = await openSession(0)
      const painfulExerciseIds = [await idOf(0, 'barbell-curl')]
      await finish(sessionId, { ...PAIN, painfulExerciseIds })
      expect(await named(sessionId)).toHaveLength(1)

      await finish(sessionId, EASY)
      expect(await named(sessionId)).toEqual([])
    })

    it('records nothing when the user is not sure', async () => {
      const sessionId = await openSession(0)
      await finish(sessionId, { ...PAIN, painfulJoint: 'ELBOW', painfulExerciseIds: [] })
      expect(await named(sessionId)).toEqual([])
    })

    describe('after swapping a lift for the day', () => {
      /** Does the first anchor as a dip, and the second as planned. */
      const swapPress = async () => {
        const program = await activeProgram()
        const [press, row] = program.days[0]!.slots
        const dip = await db().exercise.findFirstOrThrow({ where: { slug: 'weighted-dip' } })
        const sessionId = await openSession(0)
        const set = {
          setNumber: 1,
          weight: 20,
          reps: 6,
          rir: 2,
          isWarmup: false,
          completedAt: new Date(),
        }
        await recordSets(caller.id, sessionId, [
          { ...set, clientId: crypto.randomUUID(), exerciseId: dip.id, programSlotId: press!.id },
          {
            ...set,
            clientId: crypto.randomUUID(),
            exerciseId: row!.exercise.id,
            programSlotId: row!.id,
          },
        ])
        return { sessionId, program, dipId: dip.id }
      }

      it('records the stand-in, holds volume and leaves the plan alone', async () => {
        const { sessionId, program, dipId } = await swapPress()
        await finish(sessionId, { ...PAIN, painfulExerciseIds: [dipId] })

        expect(await named(sessionId)).toEqual([{ exercise: { slug: 'weighted-dip' } }])
        expect((await activeProgram()).id).toBe(program.id)
        expect((await adjustmentsFor(0)).size).toBe(0)
      })

      it('does not blame the planned lift when the user is not sure', async () => {
        const { sessionId } = await swapPress()
        await finish(sessionId, PAIN)
        expect(await anchorSlugs(0)).toEqual(['dumbbell-bench-press', 'single-arm-dumbbell-row'])
      })

      it('swaps the planned lift when the user names it', async () => {
        const { sessionId } = await swapPress()
        const painfulExerciseIds = [await idOf(0, 'dumbbell-bench-press')]
        await finish(sessionId, { ...PAIN, painfulExerciseIds })
        expect(await anchorSlugs(0)).toEqual(['machine-chest-press', 'barbell-row'])
      })
    })

    it('refuses a lift from outside the session, and a lift without real pain', async () => {
      const elsewhere = await idOf(1, 'barbell-back-squat')
      const sessionId = await openSession(0)

      const outside = await finishSessionAction(sessionId, {
        ...PAIN,
        painfulExerciseIds: [elsewhere],
      })
      const painless = await finishSessionAction(sessionId, {
        ...EASY,
        painfulExerciseIds: [await idOf(0, 'barbell-curl')],
      })

      expect(outside.error).toContain('not part of this session')
      expect(painless.error).not.toBeNull()
      const session = await db().session.findUniqueOrThrow({ where: { id: sessionId } })
      expect(session.status).toBe('IN_PROGRESS')
    })
  })

  it('finds no swap for the back extension, and leaves the block alone', async () => {
    // Nothing else fits a bodyweight-only hinge, and no hinge is gentler.
    await giveUserAProgram(caller.id, { availableEquipment: ['BODYWEIGHT'] })
    expect(await anchorSlugs(3)).toEqual(['back-extension'])

    const before = await activeProgram()
    const swap = await findJointPainSwap(caller.id, await position(3))
    expect(swap?.plans.UNSURE.guessed.map(({ to }) => to)).toEqual([null])

    await finish(await openSession(3), PAIN)

    expect((await activeProgram()).id).toBe(before.id)
  })

  it('swaps nothing in the last week, when the day does not come round again', async () => {
    const before = await activeProgram()
    expect(await findJointPainSwap(caller.id, await position(1, before.weeks))).toBeNull()

    await finish(await openSession(1, before.weeks), PAIN)

    expect((await activeProgram()).id).toBe(before.id)
  })

  it('starts a new block clean, and leaves it alone when an old session reports pain', async () => {
    await finish(await trainDay(0), EASY)
    const sessionId = await openSession(1)
    await giveUserAProgram(caller.id)
    const fresh = await activeProgram()

    await finish(sessionId, PAIN)

    expect((await activeProgram()).id).toBe(fresh.id)
    expect((await adjustmentsFor(0)).size).toBe(0)
  })

  it('never reads another user’s changes', async () => {
    await finish(await trainDay(0), EASY)
    const { rootProgramId } = await activeProgram()
    const stranger = await createTestUser('swap-stranger')

    const read = await getVolumeAdjustments(stranger.id, rootProgramId, {
      dayIndex: 0,
      weekIndex: 2,
    })
    expect(read.size).toBe(0)
  })
})
