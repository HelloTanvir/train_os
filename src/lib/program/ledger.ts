import { SECONDARY_SET_FRACTION } from '@/lib/training/volume'
import {
  BUDGETED_MUSCLES,
  type BudgetedMuscle,
  type Equipment,
  type MovementPattern,
  type Plan,
} from '@/lib/validation/domain'
import type { WeeklyTarget } from './budget'
import type { CatalogueExercise } from './catalogue'
import type { ComposedDay, TrimmedSlot, UncoveredPattern } from './compose'
import { PATTERN_MUSCLES } from './patterns'
import { daysOffered, PLANS } from './plans'

/** A muscle this far under target counts as short. Fractional counting lands on halves. */
export const SHORTFALL_TOLERANCE_SETS = 1

export interface MuscleLedgerRow {
  muscle: BudgetedMuscle
  /** Sets where this muscle is the exercise's primary target. */
  direct: number
  /** Half a set for each time it is a secondary. */
  fractional: number
  total: number
  target: number
  floor: number
  ceiling: number
  isPriority: boolean
  isShort: boolean
  isOverCeiling: boolean
}

export type ShortfallReason = 'EQUIPMENT' | 'TIME' | 'DAYS'

export interface Shortfall {
  muscle: BudgetedMuscle
  missingSets: number
  reason: ShortfallReason
  /** One sentence saying what actually caused it. */
  explanation: string
  /** What the user could change, in the order most likely to help. */
  options: string[]
}

export interface VolumeLedger {
  rows: MuscleLedgerRow[]
  shortfalls: Shortfall[]
}

/**
 * Weekly sets per muscle, counted fractionally.
 *
 * A set counts fully for the muscle it directly trains and half for each muscle it assists.
 * Counting them as equal is the fastest way to make the whole model wrong: a push day would
 * read as covering the triceps twice over, and the engine would stop programming triceps
 * work that the user actually needs.
 */
export function countWeeklySets(days: readonly ComposedDay[]): Map<
  BudgetedMuscle,
  {
    direct: number
    fractional: number
  }
> {
  const counts = new Map<BudgetedMuscle, { direct: number; fractional: number }>(
    BUDGETED_MUSCLES.map((muscle) => [muscle, { direct: 0, fractional: 0 }]),
  )

  for (const day of days) {
    for (const slot of day.slots) {
      const primary = counts.get(slot.exercise.primaryMuscle as BudgetedMuscle)
      if (primary) primary.direct += slot.targetSets

      for (const muscle of slot.exercise.secondaryMuscles) {
        const secondary = counts.get(muscle as BudgetedMuscle)
        if (secondary) secondary.fractional += slot.targetSets * SECONDARY_SET_FRACTION
      }
    }
  }

  return counts
}

interface LedgerInputs {
  days: readonly ComposedDay[]
  targets: ReadonlyMap<BudgetedMuscle, WeeklyTarget>
  uncovered: readonly UncoveredPattern[]
  trimmed: readonly TrimmedSlot[]
  /** Every programmable exercise, not just the ones this user's equipment allows. */
  catalogue: readonly CatalogueExercise[]
  availableEquipment: ReadonlySet<Equipment>
  plan: Plan
  daysPerWeek: number
  sessionMinutes: number
}

export function buildVolumeLedger(inputs: LedgerInputs): VolumeLedger {
  const counts = countWeeklySets(inputs.days)
  const rows: MuscleLedgerRow[] = []
  const shortfalls: Shortfall[] = []

  for (const muscle of BUDGETED_MUSCLES) {
    const target = inputs.targets.get(muscle)
    const count = counts.get(muscle)
    if (!target || !count) continue

    const total = count.direct + count.fractional
    const isShort = total < target.weeklySets - SHORTFALL_TOLERANCE_SETS

    rows.push({
      muscle,
      direct: count.direct,
      fractional: count.fractional,
      total,
      target: target.weeklySets,
      floor: target.floor,
      ceiling: target.ceiling,
      isPriority: target.isPriority,
      isShort,
      isOverCeiling: total > target.ceiling,
    })

    if (isShort) {
      shortfalls.push(explainShortfall(muscle, target.weeklySets - total, inputs))
    }
  }

  return { rows, shortfalls }
}

/**
 * Says why a muscle is short, and what would actually fix it.
 *
 * The order of the checks is the order of blame. Equipment first: if a pattern could not be
 * filled at all, no amount of extra time helps. Then time: the slots existed and were cut to
 * fit the session. Only when neither applies is the answer that the week does not have
 * enough days in it.
 */
function explainShortfall(
  muscle: BudgetedMuscle,
  missingSets: number,
  inputs: LedgerInputs,
): Shortfall {
  const trains = (pattern: MovementPattern): boolean => {
    const { primary, secondary } = PATTERN_MUSCLES[pattern]
    return primary === muscle || secondary.includes(muscle)
  }

  const blockedPatterns = [
    ...new Set(inputs.uncovered.filter((gap) => trains(gap.pattern)).map((gap) => gap.pattern)),
  ]

  if (blockedPatterns.length > 0) {
    const unlocking = [
      ...new Set(
        inputs.catalogue
          .filter((exercise) => blockedPatterns.includes(exercise.movementPattern))
          .map((exercise) => exercise.equipment)
          .filter((equipment) => !inputs.availableEquipment.has(equipment)),
      ),
    ]

    return {
      muscle,
      missingSets,
      reason: 'EQUIPMENT',
      explanation: `Nothing in your equipment covers ${blockedPatterns.join(', ').toLowerCase().replaceAll('_', ' ')}, so those slots went unfilled.`,
      options:
        unlocking.length > 0
          ? [
              `Add ${unlocking.map((e) => e.toLowerCase()).join(' or ')} and the engine can fill them.`,
              'Or add the movement to a session by hand from the library.',
            ]
          : ['Add the movement to a session by hand from the library.'],
    }
  }

  const canAddADay = daysOffered(inputs.plan).some((days) => days === inputs.daysPerWeek + 1)
  const { name, focus } = PLANS[inputs.plan]
  // A plan with its own focus gives the other muscles less on purpose, and takes no other priority.
  const giveItMore =
    focus.length > 0
      ? 'The Balanced plan gives it more.'
      : canAddADay
        ? 'Or make it a priority muscle and accept the trade elsewhere.'
        : 'Make it a priority muscle and accept the trade elsewhere.'

  const cutSlots = inputs.trimmed.filter((slot) => trains(slot.pattern))

  if (cutSlots.length > 0) {
    const names = [...new Set(cutSlots.map((slot) => slot.exerciseName))]
    return {
      muscle,
      missingSets,
      reason: 'TIME',
      explanation: `${names.join(' and ')} did not fit inside ${inputs.sessionMinutes} minutes.`,
      options: [
        `Give yourself ${inputs.sessionMinutes === 45 ? 60 : 90} minutes and they come back.`,
        ...(canAddADay
          ? [`Or train ${inputs.daysPerWeek + 1} days a week and the same work spreads further.`]
          : []),
      ],
    }
  }

  return {
    muscle,
    missingSets,
    reason: 'DAYS',
    explanation:
      focus.length > 0
        ? `${name} leaves it fewer sets to make room for its own focus.`
        : `At ${inputs.daysPerWeek} days there is no slot left to give it.`,
    options: [
      ...(canAddADay ? [`Train ${inputs.daysPerWeek + 1} days a week.`] : []),
      giveItMore,
      'Or accept maintenance for this block — it will not go backwards.',
    ],
  }
}
