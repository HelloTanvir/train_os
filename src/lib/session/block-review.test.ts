import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { getBlock, getNextLoads, listBlocks } from '@/lib/db/block-review'
import { db } from '@/lib/db/client'
import { getActiveProgram, type StoredProgram } from '@/lib/db/programs'
import { recordSets, skipDay, startSession } from '@/lib/db/sessions-write'
import { compareBlocks, reviewBlock } from '@/lib/insights/block-review'
import { startDeloadAction, swapAccessoriesAction } from '@/lib/program/actions'
import type { SessionFeedbackInput } from '@/lib/validation/session'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { finishSessionAction } from './actions'

// The real actions against the real database; only the request around them is stubbed.
const caller = vi.hoisted(() => ({ id: '' }))
vi.mock('@/lib/auth/guards', () => ({ requireUser: async () => caller }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }))

const hasDatabase = Boolean(process.env.DATABASE_URL)
const STEADY: SessionFeedbackInput = { pump: 1, soreness: 1, jointPain: 0, workload: 1 }

async function activeProgram(): Promise<StoredProgram> {
  const program = await getActiveProgram(caller.id)
  if (!program) throw new Error('Expected an active program.')
  return program
}

/** Trains a day in full, every set at the top of its range. Returns the sets logged. */
async function train(dayIndex: number, weekIndex: number, weight: number, feedback = STEADY) {
  const day = (await activeProgram()).days[dayIndex]!
  const sessionId = await startSession(caller.id, day.id, weekIndex)
  const count = await recordSets(
    caller.id,
    sessionId,
    day.slots.flatMap((slot) =>
      Array.from({ length: slot.targetSets }, (_, index) => ({
        clientId: crypto.randomUUID(),
        exerciseId: slot.exercise.id,
        programSlotId: slot.id,
        setNumber: index + 1,
        weight,
        reps: slot.repRangeHigh,
        rir: 1,
        isWarmup: false,
        completedAt: new Date(),
      })),
    ),
  )
  expect(await finishSessionAction(sessionId, feedback)).toEqual({ error: null })
  return count
}

describe.skipIf(!hasDatabase).sequential('reviewing a block that was changed on the way', () => {
  let rootId = ''
  let plan: StoredProgram
  let logged = 0
  let hurtId = ''

  beforeAll(async () => {
    await deleteTestUsers()
    caller.id = (await createTestUser('reviewer')).id
    rootId = await giveUserAProgram(caller.id)
    plan = await activeProgram()
    hurtId = plan.days[1]!.slots[0]!.exercise.id

    logged += await train(0, 1, 60, { ...STEADY, workload: 0 })
    logged += await train(1, 1, 60, {
      ...STEADY,
      jointPain: 2,
      painfulJoint: 'KNEE',
      painfulExerciseIds: [hurtId],
    })
    expect(await swapAccessoriesAction()).toEqual({ error: null })
    await skipDay(caller.id, (await activeProgram()).days[2]!.id, 1)
  }, 60_000)

  afterAll(async () => {
    await deleteTestUsers()
  })

  it('follows the block through both of its rewrites', async () => {
    const block = await getBlock(caller.id, rootId)
    const { sessions, sets, changes } = reviewBlock(block!.review)

    expect(sessions).toEqual({ planned: 24, done: 2, dropped: 1, missed: 0, left: 21 })
    expect(sets).toEqual({ asked: logged, done: logged })
    expect(changes.map(({ kind, week }) => [kind, week])).toEqual([
      ['LIFTS', 1],
      ['LIFTS', 1],
      ['DROPPED', 1],
      ['SETS', 2],
    ])

    const [pain, rotation] = changes.filter((change) => change.kind === 'LIFTS')
    expect(pain!.reason).toContain('You reported knee pain')
    expect(pain!.swaps).toHaveLength(1)
    expect(pain!.swaps[0]!.from).toBe(plan.days[1]!.slots[0]!.exercise.name)
    expect(rotation!.reason).toContain('swapped. The main lifts')
    expect(rotation!.swaps.length).toBeGreaterThan(1)
    expect(changes.at(-1)).toMatchObject({ change: 1, reason: 'session felt easy' })
  })

  it('says a lift that filled its range goes up next time', async () => {
    const next = await getNextLoads(caller.id, 'KG', await activeProgram())
    expect(next.get(plan.days[0]!.slots[0]!.exercise.id)).toMatchObject({
      action: 'ADD_LOAD',
      nextWeight: 62.5,
    })
  })

  it('holds that lift instead once the deload is next', async () => {
    expect(await startDeloadAction()).toEqual({ error: null })

    const next = await getNextLoads(caller.id, 'KG', await activeProgram())
    expect(next.get(plan.days[0]!.slots[0]!.exercise.id)).toMatchObject({ action: 'HOLD' })
    const { sessions } = reviewBlock((await getBlock(caller.id, rootId))!.review)
    expect(sessions).toMatchObject({ missed: 17, left: 4 })
  })

  it('compares it with the block that replaced it, and lists each block once', async () => {
    const nextId = await giveUserAProgram(caller.id, { daysPerWeek: 3 })
    const block = (await getBlock(caller.id, rootId))!

    expect(block.review.isActive).toBe(false)
    expect(reviewBlock(block.review).sessions).toMatchObject({ missed: 21, left: 0 })
    expect(block.painfulLifts.map(({ id }) => id)).toEqual([hurtId])
    expect(block.next?.rootProgramId).toBe(nextId)

    const last = block.review.versions.at(-1)!
    const change = compareBlocks({ ...last, constraints: block.constraints }, block.next!, [])
    expect(change.settings).toEqual(['Days a week: 4 to 3.'])

    expect((await listBlocks(caller.id)).map((entry) => entry.rootProgramId)).toEqual([
      nextId,
      rootId,
    ])
  })

  it('refuses another user’s block, a rewrite’s own id and an id that does not exist', async () => {
    const stranger = await createTestUser('review-stranger')
    const rewrite = await db().program.findFirst({ where: { rootProgramId: rootId } })

    expect(await getBlock(stranger.id, rootId)).toBeNull()
    expect(await getBlock(caller.id, rewrite!.id)).toBeNull()
    expect(await getBlock(caller.id, 'nope')).toBeNull()
    expect(await listBlocks(stranger.id)).toEqual([])
  })
})
