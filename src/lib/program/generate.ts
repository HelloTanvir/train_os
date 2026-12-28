import { BUDGETED_MUSCLES, type BudgetedMuscle, type Split } from '@/lib/validation/domain'
import {
  DEFAULT_MUSCLE_BUDGETS,
  weeklyTargets,
  type MuscleBudget,
  type WeeklyTarget,
} from './budget'
import type { CatalogueExercise } from './catalogue'
import {
  capDirectSetsPerSession,
  composeWeek,
  reconcileRedistribution,
  trimToTimeBudget,
  type ComposedDay,
  type PreviousBlock,
  type RedistributedSet,
  type TrimmedSlot,
  type UncoveredPattern,
} from './compose'
import { isShortSession, type Constraints } from './constraints'
import { EXPERIENCE_RULES } from './experience'
import { addSetsWhereTimeAllows } from './fill'
import { buildVolumeLedger, type VolumeLedger } from './ledger'
import { selectSplit } from './split'
import { estimateSessionMinutes } from './time'

/** §7.8. Five weeks of accumulating effort, then a deload. */
export const BLOCK_WEEKS = 6

export type EngineNoteKind =
  'EXPERIENCE' | 'PRIORITY_TRADE' | 'REDISTRIBUTED' | 'UNCOVERED' | 'SHORTFALL' | 'ALL_CLEAR'

/** What the program page tells the user about the plan it just built. */
export interface EngineNote {
  kind: EngineNoteKind
  text: string
}

export interface GeneratedProgram {
  split: Split
  splitName: string
  splitRationale: string
  weeks: number
  days: ComposedDay[]
  estimatedMinutesPerDay: number[]
  targets: Map<BudgetedMuscle, WeeklyTarget>
  ledger: VolumeLedger
  notes: EngineNote[]
  /** Kept so the UI can say exactly what could not be built and why. */
  uncovered: UncoveredPattern[]
  trimmed: TrimmedSlot[]
  redistributed: RedistributedSet[]
}

export interface GenerateInputs {
  constraints: Constraints
  /** Published, programmable exercises only. */
  catalogue: readonly CatalogueExercise[]
  budgets?: Record<BudgetedMuscle, MuscleBudget>
  /** The block this one replaces. Its anchors stay where they fit and its accessories rotate. */
  previous?: PreviousBlock | undefined
}

/**
 * Builds a block from a set of constraints.
 *
 * The order of the stages is the order the rules constrain each other in, and it cannot be
 * rearranged: the split decides the days, the days decide the slots, the cap moves volume
 * between days, the clock removes what still does not fit, an experienced lifter's extra sets
 * take whatever time is left, and only then can the ledger say
 * what the user actually ended up with. Reporting before trimming would report a plan that
 * was never going to happen.
 *
 * Pure, and deterministic for a given input. The same constraints after the same block always
 * give the same program, which is what makes it testable and what makes "why did it change?" answerable.
 */
export function generateProgram(inputs: GenerateInputs): GeneratedProgram {
  const { constraints, catalogue } = inputs
  const budgets = inputs.budgets ?? DEFAULT_MUSCLE_BUDGETS

  const split = selectSplit(constraints.daysPerWeek)
  const targets = weeklyTargets(budgets, constraints.priorityMuscles, constraints.experience)

  const { days, uncovered } = composeWeek(
    split.days,
    catalogue,
    {
      availableEquipment: new Set(constraints.availableEquipment),
      excludedIds: new Set(constraints.excludedExerciseIds),
      preferLowFatigue: isShortSession(constraints),
    },
    inputs.previous,
    constraints.experience,
  )

  const capped = capDirectSetsPerSession(days, BUDGETED_MUSCLES)
  const trimmed = trimToTimeBudget(days, constraints.sessionMinutes)
  // The cap chose destinations before the clock had its turn, and the clock deletes slots.
  const redistributed = reconcileRedistribution(days, capped)

  const { extraWeeklySets } = EXPERIENCE_RULES[constraints.experience]
  const goals = new Map(
    [...targets].map(([muscle, { weeklySets, ceiling }]) => [
      muscle,
      Math.min(ceiling, weeklySets + extraWeeklySets),
    ]),
  )
  const extraSets =
    extraWeeklySets > 0
      ? addSetsWhereTimeAllows(days, goals, targets, constraints.sessionMinutes)
      : 0

  const ledger = buildVolumeLedger({
    days,
    targets,
    uncovered,
    trimmed,
    catalogue,
    availableEquipment: new Set(constraints.availableEquipment),
    daysPerWeek: constraints.daysPerWeek,
    sessionMinutes: constraints.sessionMinutes,
  })

  return {
    split: split.split,
    splitName: split.name,
    splitRationale: split.rationale,
    weeks: BLOCK_WEEKS,
    days,
    estimatedMinutesPerDay: days.map((day) => estimateSessionMinutes(day.slots)),
    targets,
    ledger,
    notes: [
      ...experienceNotes(constraints, extraSets),
      ...buildNotes({ constraints, targets, ledger, redistributed, uncovered }),
      ...painNotes(inputs.previous?.painfulIds ?? [], days, catalogue),
    ],
    uncovered,
    trimmed,
    redistributed,
  }
}

function buildNotes(input: {
  constraints: Constraints
  targets: ReadonlyMap<BudgetedMuscle, WeeklyTarget>
  ledger: VolumeLedger
  redistributed: readonly RedistributedSet[]
  uncovered: readonly UncoveredPattern[]
}): EngineNote[] {
  const notes: EngineNote[] = []
  const { constraints, ledger, redistributed } = input

  if (constraints.priorityMuscles.length > 0) {
    const raised = constraints.priorityMuscles.map(readable).join(' and ')
    notes.push({
      kind: 'PRIORITY_TRADE',
      text: `${raised} got five extra sets each. Everything else dropped two to keep total fatigue roughly flat — you cannot raise one muscle for free.`,
    })
  }

  const moved = redistributed.filter((move) => move.toDayIndex !== null)
  const lost = redistributed.filter((move) => move.toDayIndex === null)

  if (moved.length > 0) {
    const muscles = [...new Set(moved.map((move) => readable(move.muscle)))].join(', ')
    notes.push({
      kind: 'REDISTRIBUTED',
      text: `Some ${muscles} volume moved to its second session of the week. Past about eight direct sets in one day, more sets return very little.`,
    })
  }

  if (lost.length > 0) {
    const muscles = [...new Set(lost.map((move) => readable(move.muscle)))].join(', ')
    const sets = lost.reduce((total, move) => total + move.sets, 0)
    notes.push({
      kind: 'REDISTRIBUTED',
      text: `${sets} ${muscles} set${sets === 1 ? '' : 's'} had nowhere to go — every other session that trains it is already at its limit for the day, or did not fit inside ${constraints.sessionMinutes} minutes.`,
    })
  }

  if (input.uncovered.length > 0) {
    const patterns = [...new Set(input.uncovered.map((gap) => readable(gap.pattern)))].join(', ')
    notes.push({
      kind: 'UNCOVERED',
      text: `Your equipment does not cover ${patterns}. Those slots are empty rather than filled with something that does not belong there.`,
    })
  }

  notes.push(...shortfallNotes(ledger))

  if (notes.length === 0) {
    notes.push({
      kind: 'ALL_CLEAR',
      text: 'Every muscle is at or above target inside the time you have.',
    })
  }

  return notes
}

/** What the user's experience changed. The middle answer changes nothing, so it says nothing. */
function experienceNotes(constraints: Constraints, extraSets: number): EngineNote[] {
  if (constraints.experience === 'BEGINNER') {
    return [
      {
        kind: 'EXPERIENCE',
        text: 'You are new to lifting, so there are fewer sets and no week goes closer than 2 reps from failure. Early on, less work still builds strength.',
      },
    ]
  }

  if (constraints.experience === 'ADVANCED') {
    return [
      {
        kind: 'EXPERIENCE',
        text:
          extraSets > 0
            ? `${extraSets} extra accessory set${extraSets === 1 ? '' : 's'} a week for your experience, where the time and the daily limits allow.`
            : `Your experience allows for more sets, but none fit inside ${constraints.sessionMinutes} minutes.`,
      },
    ]
  }

  return []
}

/** Names the lifts kept out because they hurt, so that one going missing is not a mystery. */
export function painNotes(
  painfulIds: readonly string[],
  days: readonly { slots: readonly { exercise: { id: string } }[] }[],
  catalogue: readonly CatalogueExercise[],
): EngineNote[] {
  const planned = new Set(days.flatMap((day) => day.slots.map((slot) => slot.exercise.id)))
  const names = catalogue
    .filter(({ id }) => painfulIds.includes(id) && !planned.has(id))
    .map(({ name }) => name)
  if (names.length === 0) return []
  return [{ kind: 'REDISTRIBUTED', text: `Left out because they hurt: ${names.join(', ')}.` }]
}

/** Every muscle left short, why, and the change most likely to fix it. */
export function shortfallNotes(ledger: VolumeLedger): EngineNote[] {
  return ledger.shortfalls.map((shortfall) => ({
    kind: 'SHORTFALL',
    text: `${readable(shortfall.muscle)} is ${round(shortfall.missingSets)} sets under target. ${shortfall.explanation} ${shortfall.options[0] ?? ''}`.trim(),
  }))
}

function readable(value: string): string {
  return value.toLowerCase().replaceAll('_', ' ')
}

function round(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}
