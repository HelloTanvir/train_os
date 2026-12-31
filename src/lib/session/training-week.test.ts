import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'
import InsightsPage from '@/app/(app)/insights/page'
import ProgramPage from '@/app/(app)/program/page'
import { db } from '@/lib/db/client'
import { getActiveProgram } from '@/lib/db/programs'
import { getProgramProgress } from '@/lib/db/sessions'
import { skipDay, startSession } from '@/lib/db/sessions-write'
import { startDeloadAction, swapAccessoriesAction } from '@/lib/program/actions'
import { nextScheduledSession, scheduleFor } from '@/lib/program/schedule'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { finishSessionAction, restartWeekAction } from './actions'

const signedIn = vi.hoisted(() => ({ id: '' }))
vi.mock('@/lib/auth/guards', () => ({ requireUser: async () => signedIn }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }))

const hasDatabase = Boolean(process.env.DATABASE_URL)

async function activeProgram() {
  const program = await getActiveProgram(signedIn.id)
  if (!program) throw new Error('The test user has no active block.')
  return program
}

async function train(weekIndex: number, dayIndexes = [0, 1, 2, 3]) {
  const { days } = await activeProgram()
  for (const day of days.filter((entry) => dayIndexes.includes(entry.dayIndex))) {
    const sessionId = await startSession(signedIn.id, day.id, weekIndex)
    const feedback = { pump: 1, soreness: 1, jointPain: 0, workload: 1 }
    expect(await finishSessionAction(sessionId, feedback)).toEqual({ error: null })
  }
}

async function nextSession() {
  const program = await activeProgram()
  const progress = await getProgramProgress(signedIn.id, program.rootProgramId)
  const next = nextScheduledSession(scheduleFor(program, progress))
  return next && { weekIndex: next.weekIndex, dayIndex: next.dayIndex }
}

/** The header is the first thing each page renders, and its eyebrow names the week. */
const eyebrow = (page: ReactElement<{ children: ReactElement<{ eyebrow: string }>[] }>) =>
  page.props.children[0]?.props.eyebrow

async function expectWeekShown(weekIndex: number) {
  expect(eyebrow(await ProgramPage())).toContain(`Week ${weekIndex} of 6`)
  expect(eyebrow(await InsightsPage())).toBe(`Week ${weekIndex} of 6`)
}

describe.skipIf(!hasDatabase).sequential('the training week', () => {
  beforeEach(async () => {
    signedIn.id = (await createTestUser('training-week')).id
    await giveUserAProgram(signedIn.id)
  }, 60_000)

  afterAll(async () => {
    await deleteTestUsers()
  })

  it('advances on Program and Insights as weeks are finished', async () => {
    await expectWeekShown(1)
    await train(1, [0, 1, 2])
    await expectWeekShown(1)
    await train(1, [3])
    await expectWeekShown(2)
    await train(2)
    await expectWeekShown(3)
  })

  it('advances when the last day of a week is dropped', async () => {
    await train(1, [0, 1, 2])
    await skipDay(signedIn.id, (await activeProgram()).days[3]!.id, 1)
    await expectWeekShown(2)
  })

  it('drops only what is left of a week under way, and only once', async () => {
    await train(1)
    await train(2, [0])

    expect(await restartWeekAction()).toEqual({ error: null })
    expect(await nextSession()).toEqual({ weekIndex: 3, dayIndex: 0 })
    expect(await db().skippedDay.count({ where: { weekIndex: 2 } })).toBe(3)

    expect((await restartWeekAction()).error).toMatch(/already clean/)
    expect(await nextSession()).toEqual({ weekIndex: 3, dayIndex: 0 })
    expect(await db().session.count({ where: { userId: signedIn.id } })).toBe(5)
  })

  it('jumps to the deload from a later week, then finishes the block', async () => {
    await train(1)
    await train(2, [0])

    expect(await startDeloadAction()).toEqual({ error: null })
    await expectWeekShown(6)
    expect((await startDeloadAction()).error).toMatch(/already on the easy week/)

    await train(6)
    expect(await nextSession()).toBeNull()
    await expectWeekShown(6)
    expect((await restartWeekAction()).error).toMatch(/already finished/)
  })

  it('refuses a deload to someone who reached that week by training', async () => {
    for (const week of [1, 2, 3, 4, 5]) await train(week)
    await expectWeekShown(6)
    expect((await startDeloadAction()).error).toMatch(/already on the easy week/)
  })

  it('keeps its place through a mid-block swap, and leaves the old plan frozen', async () => {
    await train(1)
    await train(2, [0])
    const before = await activeProgram()

    expect(await swapAccessoriesAction()).toEqual({ error: null })

    expect((await activeProgram()).id).not.toBe(before.id)
    expect(await nextSession()).toEqual({ weekIndex: 2, dayIndex: 1 })
    await expectWeekShown(2)

    const slots = await db().programSlot.findMany({
      where: { programDay: { programId: before.id } },
      select: { id: true, exerciseId: true, targetSets: true },
    })
    const planned = before.days.flatMap((day) => day.slots)
    expect(new Map(slots.map((slot) => [slot.id, [slot.exerciseId, slot.targetSets]]))).toEqual(
      new Map(planned.map((slot) => [slot.id, [slot.exercise.id, slot.targetSets]])),
    )
  })
})
