import {
  BUDGETED_MUSCLES,
  type BudgetedMuscle,
  type Experience,
  type Plan,
} from '@/lib/validation/domain'
import { joinNames } from '@/lib/format'
import type { SessionFeedbackScores } from './autoregulation'
import type { WeeklyTarget } from './budget'
import type { ComposedDay } from './compose'
import type { Constraints } from './constraints'
import type { EffectiveSlot } from './effective'
import { addSetsWhereTimeAllows, removeSets, weeklyTotals } from './fill'

/** The most one block may move a muscle's weekly sets. */
export const MAX_CARRY_STEP = 2
/** The furthest a muscle may drift from the standard plan over any number of blocks. */
export const MAX_CARRIED_SETS = 4
/** Below this many answered workouts for a muscle, nothing new is learned about it. */
export const MIN_WORKOUTS_TO_LEARN = 3

/** Weekly accessory sets above or below the standard plan, per muscle. Zeroes are left out. */
export type CarriedSets = Partial<Record<BudgetedMuscle, number>>

/** What earlier blocks taught, and the settings it was learned under. */
export interface Carried {
  sets: CarriedSets
  plan: Plan
  priorityMuscles: readonly BudgetedMuscle[]
  experience: Experience
}

/** One finished workout, as asked for that week and as done. */
export interface AnsweredWorkout {
  isDeload: boolean
  feedback: SessionFeedbackScores
  slots: readonly (Pick<EffectiveSlot, 'role' | 'plannedSets' | 'effectiveSets'> & {
    exercise: { primaryMuscle: string }
    doneSets: number
  })[]
}

/**
 * How many weekly sets each muscle should start the next block above or below standard.
 *
 * Each workout says how many sets suited the user that day: what the day really added or cut,
 * moved one by the answer. Reading the answer alone would lose "one extra was about right", which
 * is the most useful thing it says. The middle of those is taken, so one odd day decides nothing.
 *
 * Only effort and lasting soreness count here. The one-week changes also add a set for a low pump
 * or no soreness, and soreness fades with practice, so carrying those would add sets every block
 * to somebody who simply no longer gets sore.
 *
 * Joint pain overrides: a muscle trained on a day that hurt starts no higher than standard.
 */
export function learnCarriedSets(input: {
  carried: CarriedSets
  workouts: readonly AnsweredWorkout[]
  /** The plan the block ended on. */
  days: readonly {
    slots: readonly { role: string; exercise: { primaryMuscle: string } }[]
  }[]
  /** Away long enough that extra sets are no longer earned. */
  isLongBreak: boolean
}): CarriedSets {
  const result: CarriedSets = {}

  for (const muscle of BUDGETED_MUSCLES) {
    const trained = input.workouts.filter(({ slots }) =>
      slots.some((slot) => slot.exercise.primaryMuscle === muscle),
    )
    const suited = trained.flatMap((workout) => setsThatSuited(workout, muscle))
    const exposures = input.days.filter(({ slots }) =>
      slots.some((slot) => isAccessoryFor(slot, muscle)),
    ).length

    const step =
      suited.length < MIN_WORKOUTS_TO_LEARN
        ? 0
        : clamp(Math.trunc(median(suited)) * exposures, MAX_CARRY_STEP)
    const total = clamp((input.carried[muscle] ?? 0) + step, MAX_CARRIED_SETS)

    const hurt = trained.some(({ feedback }) => feedback.jointPain >= 2)
    const allowed = hurt || input.isLongBreak ? Math.min(0, total) : total
    if (allowed !== 0) result[muscle] = allowed
  }

  return result
}

/** Nothing for a deload, which is light on purpose, or a day with no accessory to change. */
function setsThatSuited(
  { isDeload, feedback, slots }: AnsweredWorkout,
  muscle: BudgetedMuscle,
): number[] {
  const accessories = slots.filter((slot) => isAccessoryFor(slot, muscle))
  if (isDeload || accessories.length === 0) return []

  const added = accessories.reduce((sum, slot) => sum + slot.effectiveSets - slot.plannedSets, 0)
  const suited = added + effortVote(feedback)
  // Half a workout can feel easy because it was half a workout.
  const isComplete = slots.every((slot) => slot.doneSets >= slot.effectiveSets)
  return [isComplete ? suited : Math.min(0, suited)]
}

function effortVote({ workload, soreness }: SessionFeedbackScores): number {
  if (workload >= 2 || soreness >= 2) return -1
  return workload <= 0 ? 1 : 0
}

function isAccessoryFor(
  slot: { role: string; exercise: { primaryMuscle: string } },
  muscle: BudgetedMuscle,
): boolean {
  return slot.role !== 'ANCHOR' && slot.exercise.primaryMuscle === muscle
}

/**
 * What still applies under the new block's settings. Experience and the plan change every
 * muscle's standard, and a priority changes that muscle's, so what was learned against the old one says nothing.
 */
function stillValid(carried: Carried, constraints: Constraints): [BudgetedMuscle, number][] {
  if (carried.experience !== constraints.experience || carried.plan !== constraints.plan) return []
  return BUDGETED_MUSCLES.flatMap((muscle) => {
    const sets = carried.sets[muscle] ?? 0
    const wasPriority = carried.priorityMuscles.includes(muscle)
    const isPriority = constraints.priorityMuscles.includes(muscle)
    return sets !== 0 && wasPriority === isPriority ? [[muscle, sets]] : []
  })
}

/**
 * Changes a new block's accessory sets by what was carried, and says what really changed.
 *
 * Cuts go first, because they free the time the extra sets need. Sets that do not fit are not
 * added: the time the user gave is a limit they set, and what was learned is only a preference.
 */
export function applyCarriedSets(
  days: readonly ComposedDay[],
  carried: Carried,
  constraints: Constraints,
  targets: ReadonlyMap<BudgetedMuscle, WeeklyTarget>,
): { applied: CarriedSets; missed: CarriedSets } {
  const wanted = stillValid(carried, constraints)
  const before = accessorySetsByMuscle(days)

  for (const [muscle, sets] of wanted) {
    if (sets < 0) removeSets(days, muscle, -sets, targets.get(muscle)?.floor ?? 0)
  }
  const totals = weeklyTotals(days)
  const goals = new Map(
    wanted
      .filter(([, sets]) => sets > 0)
      .map(([muscle, sets]) => [
        muscle,
        Math.min((totals.get(muscle) ?? 0) + sets, targets.get(muscle)?.ceiling ?? 0),
      ]),
  )
  addSetsWhereTimeAllows(days, goals, targets, constraints.sessionMinutes)

  const after = accessorySetsByMuscle(days)
  const applied: CarriedSets = {}
  const missed: CarriedSets = {}
  for (const [muscle, sets] of wanted) {
    const change = (after.get(muscle) ?? 0) - (before.get(muscle) ?? 0)
    if (change !== 0) applied[muscle] = change
    if (change !== sets) missed[muscle] = sets - change
  }
  return { applied, missed }
}

/**
 * Lowers the target of a muscle whose sets were cut on the user's own answers. Otherwise the plan
 * would do as it was asked and then report the muscle as short.
 */
export function targetsAfterCuts(
  targets: ReadonlyMap<BudgetedMuscle, WeeklyTarget>,
  carried: CarriedSets,
): Map<BudgetedMuscle, WeeklyTarget> {
  return new Map(
    [...targets].map(([muscle, target]) => {
      const cut = Math.min(0, carried[muscle] ?? 0)
      const weeklySets = Math.max(target.floor, target.weeklySets + cut)
      return [muscle, cut < 0 ? { ...target, weeklySets } : target]
    }),
  )
}

/** Identifies what a preview was built on, so a save can tell when it has moved. */
export function carriedKey(block: { carried?: Carried } | undefined): string {
  return JSON.stringify(BUDGETED_MUSCLES.map((muscle) => block?.carried?.sets[muscle] ?? 0))
}

/** `2 more weekly sets for back and quads, 1 fewer for chest`. Empty when nothing is carried. */
export function describeCarriedSets(sets: CarriedSets): string {
  const byChange = new Map<number, string[]>()
  for (const muscle of BUDGETED_MUSCLES) {
    const change = sets[muscle]
    if (change) byChange.set(change, [...(byChange.get(change) ?? []), muscleName(muscle)])
  }

  return [...byChange]
    .sort(([a], [b]) => b - a)
    .map(([change, muscles], index) => {
      const size = Math.abs(change)
      const unit = index > 0 ? '' : size === 1 ? ' weekly set' : ' weekly sets'
      return `${size} ${change > 0 ? 'more' : 'fewer'}${unit} for ${joinNames(muscles)}`
    })
    .join(', ')
}

/** What the plan says about it, including the part it could not do. */
export function carriedNote(result: { applied: CarriedSets; missed: CarriedSets }): string | null {
  if (Object.keys(result.applied).length + Object.keys(result.missed).length === 0) return null
  const sentences: string[] = []
  const done = describeCarriedSets(result.applied)
  sentences.push(
    done ? `From your effort answers: ${done}.` : 'Your effort answers changed no sets.',
  )

  const missing = (isExtra: boolean) =>
    BUDGETED_MUSCLES.filter((muscle) => {
      const sets = result.missed[muscle] ?? 0
      return isExtra ? sets > 0 : sets < 0
    }).map(muscleName)
  const noRoom = missing(true)
  const atMinimum = missing(false)
  if (noRoom.length > 0) {
    sentences.push(
      `They point to more ${joinNames(noRoom)} work, but it does not all fit your session length and the daily limits.`,
    )
  }
  if (atMinimum.length > 0) {
    sentences.push(
      `They point to less ${joinNames(atMinimum)} work, but it is already as low as this plan goes.`,
    )
  }
  return sentences.join(' ')
}

function accessorySetsByMuscle(days: readonly ComposedDay[]): Map<BudgetedMuscle, number> {
  const slots = days.flatMap((day) => day.slots)
  return new Map(
    BUDGETED_MUSCLES.map((muscle) => [
      muscle,
      slots
        .filter((slot) => isAccessoryFor(slot, muscle))
        .reduce((sum, slot) => sum + slot.targetSets, 0),
    ]),
  )
}

function muscleName(muscle: BudgetedMuscle): string {
  return muscle.toLowerCase().replaceAll('_', ' ')
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length / 2
  const upper = sorted[Math.floor(middle)] ?? 0
  return Number.isInteger(middle) ? ((sorted[middle - 1] ?? 0) + upper) / 2 : upper
}

function clamp(value: number, limit: number): number {
  return Math.max(-limit, Math.min(limit, value))
}
