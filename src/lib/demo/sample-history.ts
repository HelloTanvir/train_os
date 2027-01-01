import 'server-only'
import { saveBodyWeight } from '@/lib/db/body-weight'
import { getBlockToReplace } from '@/lib/db/carried-sets'
import { db } from '@/lib/db/client'
import {
  getActiveProgram,
  getMuscleBudgets,
  getProgrammableCatalogue,
  type StoredDay,
} from '@/lib/db/programs'
import { payloadFrom, saveProgram } from '@/lib/db/programs-write'
import { getVolumeAdjustments } from '@/lib/db/sessions'
import { recordSets, skipDay, startSession } from '@/lib/db/sessions-write'
import { DEFAULT_CONSTRAINTS } from '@/lib/program/defaults'
import { effectiveDay } from '@/lib/program/effective'
import { generateProgram } from '@/lib/program/generate'
import { isDeloadWeek, progressExercise, weekPrescription } from '@/lib/program/progression'
import { finishWorkout } from '@/lib/session/finish'
import type { SessionFeedbackInput, SetLogInput } from '@/lib/validation/session'
import { performLift } from './lifter'

const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS

/** Monday, Tuesday, Thursday and Friday, when the week starts on a Monday. */
const DAY_OFFSETS = [0, 1, 3, 4]
const BLOCK_WEEKS = 6
/** The second block stops here, with two of this week's workouts done and the third up next. */
const CURRENT_WEEK = 3
const DONE_THIS_WEEK = 2
const NEXT_WORKOUT_DAY = (BLOCK_WEEKS + CURRENT_WEEK - 1) * 7 + 3

const ORDINARY: SessionFeedbackInput = { pump: 1, soreness: 1, jointPain: 0, workload: 1 }

interface Occurrence {
  block: number
  week: number
  day: number
}

/** The workouts worth looking at: each makes Ledger change something. */
function feedbackFor({ block, week, day }: Occurrence, lifts: StoredDay): SessionFeedbackInput {
  const at = `${block}.${week}.${day}`
  if (at === '1.1.1') return { ...ORDINARY, pump: 0 }
  if (at === '1.4.0') return { ...ORDINARY, workload: 2 }
  if (at === '2.2.0') return { ...ORDINARY, soreness: 0 }
  if (at !== '1.3.2') return ORDINARY

  const press = lifts.slots.find(({ exercise }) => exercise.movementPattern.endsWith('_PRESS'))
  return {
    ...ORDINARY,
    jointPain: 2,
    painfulJoint: 'SHOULDER',
    painfulExerciseIds: press ? [press.exercise.id] : [],
  }
}

/**
 * Gives a new account nine weeks of training that end today: a finished block, and one under way.
 *
 * It goes through what a real user goes through, one workout after another. The engine builds both
 * blocks, progression picks each weight, and the answers after a workout change what comes next. So
 * the demo cannot show something the app would not do, and a change to the app shows up here.
 *
 * Dated back from `now`, so it never looks abandoned.
 */
export async function createSampleHistory(userId: string, now: Date = new Date()): Promise<void> {
  const firstDay = now.getTime() - NEXT_WORKOUT_DAY * DAY_MS
  const last = new Map<string, { sets: ReturnType<typeof performLift>; prescribedSets: number }>()

  for (const [index, weeks] of [BLOCK_WEEKS, CURRENT_WEEK].entries()) {
    const block = index + 1
    const weeksBefore = index * BLOCK_WEEKS
    await buildBlock(userId, new Date(firstDay + (weeksBefore * 7 - 1) * DAY_MS))

    for (let week = 1; week <= weeks; week += 1) {
      const days = block === 2 && week === CURRENT_WEEK ? DONE_THIS_WEEK : DAY_OFFSETS.length
      for (const [day, offset] of DAY_OFFSETS.slice(0, days).entries()) {
        const weeksTrained = weeksBefore + week - 1
        const startedAt = new Date(firstDay + (weeksTrained * 7 + offset) * DAY_MS)
        await train(userId, { block, week, day }, weeksTrained, startedAt, last)
      }
      const date = new Date(firstDay + (weeksBefore + week - 1) * 7 * DAY_MS)
      await saveBodyWeight(userId, {
        date: date.toISOString().slice(0, 10),
        weight: 80 + Math.round((weeksBefore + week) * 1.5) / 10,
      })
    }
  }
}

async function buildBlock(userId: string, builtAt: Date): Promise<void> {
  const [active, catalogue, budgets] = await Promise.all([
    getActiveProgram(userId),
    getProgrammableCatalogue(),
    getMuscleBudgets(),
  ])
  const constraints = DEFAULT_CONSTRAINTS
  const previous = active ? await getBlockToReplace(userId, active, builtAt) : undefined
  const generated = generateProgram({ constraints, catalogue, budgets, previous })
  await saveProgram(userId, payloadFrom(constraints, generated, 1))
  await backdatePrograms(userId, builtAt)
}

async function train(
  userId: string,
  occurrence: Occurrence,
  weeksTrained: number,
  startedAt: Date,
  last: Map<string, { sets: ReturnType<typeof performLift>; prescribedSets: number }>,
): Promise<void> {
  const program = await getActiveProgram(userId)
  const day = program?.days[occurrence.day]
  if (!program || !day) throw new Error('The sample plan has no such day.')

  // One dropped day, because nobody makes every workout.
  const { week: weekIndex } = occurrence
  if (occurrence.block === 1 && weekIndex === 4 && occurrence.day === 3) {
    await skipDay(userId, day.id, weekIndex)
    return
  }

  const week = weekPrescription(weekIndex, program.constraints.experience)
  const adjustments = await getVolumeAdjustments(userId, program.rootProgramId, {
    dayIndex: day.dayIndex,
    weekIndex,
  })

  let clock = startedAt.getTime()
  const sets: SetLogInput[] = []
  for (const slot of effectiveDay(day, weekIndex, adjustments).slots) {
    const { exercise, repRangeLow, repRangeHigh, restSeconds } = slot
    const before = last.get(exercise.id)
    const suggestion = before
      ? progressExercise({
          ...before,
          daysAway: 0,
          painLastTime: null,
          repRangeLow,
          repRangeHigh,
          week,
          equipment: exercise.equipment,
          unit: 'KG',
          gym: null,
        })
      : null
    const performed = performLift(
      {
        movementPattern: exercise.movementPattern,
        equipment: exercise.equipment,
        repRangeLow,
        repRangeHigh,
        sets: slot.effectiveSets,
      },
      week,
      weeksTrained,
      suggestion,
      before?.sets[0]?.weight ?? 0,
    )
    for (const [index, set] of performed.entries()) {
      clock += 45_000 + restSeconds * 1000
      sets.push({
        ...set,
        clientId: crypto.randomUUID(),
        exerciseId: exercise.id,
        programSlotId: slot.id,
        setNumber: index + 1,
        isWarmup: false,
        completedAt: new Date(clock),
      })
    }
    // The easy week says nothing about what to lift next, as in getPreviousPerformance.
    if (!isDeloadWeek(weekIndex)) {
      last.set(exercise.id, { sets: performed, prescribedSets: slot.effectiveSets })
    }
  }

  const endedAt = new Date(clock + 2 * MINUTE_MS)
  const sessionId = await startSession(userId, day.id, weekIndex, {
    sessionId: crypto.randomUUID(),
    startedAt,
    endedAt,
  })
  await recordSets(userId, sessionId, sets)
  const problem = await finishWorkout(userId, sessionId, feedbackFor(occurrence, day), endedAt)
  if (problem) throw new Error(`The sample workout could not be finished: ${problem}`)
  await backdatePrograms(userId, endedAt)
}

/**
 * Programs are dated by the database, so any written a moment ago is later than the day being
 * replayed. The plan itself is not touched, only when it says it was made.
 */
async function backdatePrograms(userId: string, at: Date): Promise<void> {
  await db().program.updateMany({
    where: { userId, createdAt: { gt: at } },
    data: { createdAt: at },
  })
  await db().program.updateMany({
    where: { userId, archivedAt: { gt: at } },
    data: { archivedAt: at },
  })
}
