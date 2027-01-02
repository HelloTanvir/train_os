import { humanise } from '@/lib/format'
import { BUDGETED_MUSCLES, type BudgetedMuscle, type Split } from '@/lib/validation/domain'
import {
  DEFAULT_MUSCLE_BUDGETS,
  weeklyTargets,
  type MuscleBudget,
  type WeeklyTarget,
} from './budget'
import { applyCarriedSets, carriedNote, targetsAfterCuts, type CarriedSets } from './carry'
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
import { canChooseDropSets, placeDropSets } from './drop-sets'
import { EXPERIENCE_RULES } from './experience'
import { addSetsWhereTimeAllows, tradeSetsForPriorities, weeklyTotals } from './fill'
import { buildVolumeLedger, SHORTFALL_TOLERANCE_SETS, type VolumeLedger } from './ledger'
import { focusMuscles, PLANS } from './plans'
import { fitsAnchorReps, type AnchorReps } from './rep-range'
import { selectSplit } from './split'
import { canChooseTrisets, isTriset } from './supersets'
import { estimateSessionMinutes } from './time'

/** Five weeks of accumulating effort, then a deload. */
export const BLOCK_WEEKS = 6

export type EngineNoteKind =
  | 'EXPERIENCE'
  | 'PRIORITY_TRADE'
  | 'CARRIED'
  | 'REDISTRIBUTED'
  | 'UNCOVERED'
  | 'SHORTFALL'
  | 'ALL_CLEAR'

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
  /** Sets really added or cut for the last block's feedback. The next block builds on these. */
  carried: CarriedSets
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
 * between days, the clock removes what still does not fit, a new lifter's abs are topped up,
 * priority muscles take sets from the rest, drop sets go where there is time, an experienced
 * lifter's extra sets take whatever time is left, and what the last block taught adjusts the
 * result. Only then can the ledger say what the user actually ended up with.
 * Reporting before trimming would report a plan that
 * was never going to happen.
 *
 * Pure, and deterministic for a given input. The same constraints after the same block always
 * give the same program, which is what makes it testable and what makes "why did it change?" answerable.
 */
export function generateProgram(inputs: GenerateInputs): GeneratedProgram {
  const { constraints, catalogue } = inputs
  const budgets = inputs.budgets ?? DEFAULT_MUSCLE_BUDGETS

  const split = selectSplit(constraints.daysPerWeek, constraints.plan)
  const { anchorReps } = PLANS[constraints.plan]
  const standard = weeklyTargets(budgets, focusMuscles(constraints), constraints.experience)

  const { days, uncovered } = composeWeek(
    split.days,
    catalogue,
    {
      availableEquipment: new Set(constraints.availableEquipment),
      excludedIds: new Set(constraints.excludedExerciseIds),
      preferLowFatigue: isShortSession(constraints),
      anchorReps,
    },
    inputs.previous,
    constraints.experience,
  )

  const capped = capDirectSetsPerSession(days, BUDGETED_MUSCLES)
  const trimmed = trimToTimeBudget(days, constraints)
  // The cap chose destinations before the clock had its turn, and the clock deletes slots.
  const redistributed = reconcileRedistribution(days, capped)

  const { extraWeeklySets, toppedUp } = EXPERIENCE_RULES[constraints.experience]
  const fill = (muscles: readonly BudgetedMuscle[], extraSets: number) => {
    const goals = new Map(
      [...standard]
        .filter(([muscle]) => muscles.includes(muscle))
        .map(([muscle, { weeklySets, ceiling }]) => [
          muscle,
          Math.min(ceiling, weeklySets + extraSets),
        ]),
    )
    addSetsWhereTimeAllows(days, goals, standard, constraints.sessionMinutes)
  }
  // Ahead of the trade, or a priority muscle would take the time these need to reach target.
  fill(toppedUp, 0)

  const beforeTrade = { totals: weeklyTotals(days), sets: accessorySets(days) }
  tradeSetsForPriorities(days, standard, constraints.sessionMinutes)
  // Ahead of an experienced lifter's extra sets, which would take all the time there is.
  placeDropSets(days, constraints)
  if (extraWeeklySets > 0) fill(BUDGETED_MUSCLES, extraWeeklySets)
  const afterTrade = { totals: weeklyTotals(days), sets: accessorySets(days) }

  const feedback = inputs.previous?.carried
    ? applyCarriedSets(days, inputs.previous.carried, constraints, standard)
    : { applied: {}, missed: {} }
  const targets = targetsAfterCuts(standard, feedback.applied)
  const fromFeedback = carriedNote(feedback)

  const ledger = buildVolumeLedger({
    days,
    targets,
    uncovered,
    trimmed,
    catalogue,
    availableEquipment: new Set(constraints.availableEquipment),
    plan: constraints.plan,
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
      ...experienceNotes(constraints, sum(afterTrade.sets) - sum(beforeTrade.sets)),
      ...priorityNotes(
        // A plan's own focus is in its layout, which the split's reasoning already explains.
        PLANS[constraints.plan].focus.length > 0 ? [] : constraints.priorityMuscles,
        targets,
        beforeTrade.totals,
        afterTrade.totals,
        setsTaken(beforeTrade.sets, afterTrade.sets),
      ),
      ...(fromFeedback ? [{ kind: 'CARRIED' as const, text: fromFeedback }] : []),
      ...buildNotes({
        constraints,
        ledger,
        redistributed,
        uncovered,
        hasDropSets: days.some((day) => day.slots.some((slot) => slot.hasDropSet)),
        hasTrisets: days.some((day) => day.slots.some(isTriset)),
        lighterMainLifts: lighterMainLifts(days, anchorReps),
      }),
      ...painNotes(inputs.previous?.painfulIds ?? [], days, catalogue),
    ],
    uncovered,
    trimmed,
    redistributed,
    carried: feedback.applied,
  }
}

function buildNotes(input: {
  constraints: Constraints
  ledger: VolumeLedger
  redistributed: readonly RedistributedSet[]
  uncovered: readonly UncoveredPattern[]
  hasDropSets: boolean
  hasTrisets: boolean
  /** Main lifts that are never trained as heavy as the plan wants. */
  lighterMainLifts: readonly string[]
}): EngineNote[] {
  const notes: EngineNote[] = []
  const { constraints, ledger, redistributed } = input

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

  if (input.lighterMainLifts.length > 0) {
    notes.push({
      kind: 'UNCOVERED',
      text: `Not trained as heavy as this plan wants: ${input.lighterMainLifts.join(', ')}. Your equipment, or the lifts you leave out, have nothing in that place that suits such heavy sets, so they keep their usual reps.`,
    })
  }

  notes.push(...shortfallNotes(ledger))

  if (constraints.dropSets && canChooseDropSets(constraints.experience) && !input.hasDropSets) {
    notes.push({
      kind: 'UNCOVERED',
      text: `No drop sets: none of your workouts has both time for one inside ${constraints.sessionMinutes} minutes and a small dumbbell, cable or machine lift to end with it.`,
    })
  }

  const wantsTrisets =
    constraints.supersets && constraints.trisets && canChooseTrisets(constraints.experience)
  if (wantsTrisets && !input.hasTrisets) {
    notes.push({
      kind: 'UNCOVERED',
      text: 'No trisets: none of your workouts has three small lifts in a row that train different muscles and need only one machine, cable or barbell.',
    })
  }

  if (notes.length === 0) {
    notes.push({
      kind: 'ALL_CLEAR',
      text: 'Every muscle is at or above target inside the time you have.',
    })
  }

  return notes
}

function lighterMainLifts(
  days: readonly ComposedDay[],
  anchorReps: AnchorReps | undefined,
): string[] {
  if (!anchorReps) return []
  return days
    .flatMap((day) => day.slots)
    .filter((slot) => slot.role === 'ANCHOR' && !fitsAnchorReps(slot.exercise, anchorReps))
    .map((slot) => slot.exercise.name)
}

/** Sets per accessory slot, in plan order. */
function accessorySets(days: readonly ComposedDay[]): number[] {
  return days.flatMap((day) =>
    day.slots.filter((slot) => slot.role !== 'ANCHOR').map((slot) => slot.targetSets),
  )
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

function setsTaken(before: readonly number[], after: readonly number[]): number {
  return sum(before.map((sets, index) => Math.max(0, sets - (after[index] ?? 0))))
}

/** What naming a priority really bought and what it cost, counted from the plan it was traded in. */
function priorityNotes(
  priorities: readonly BudgetedMuscle[],
  targets: ReadonlyMap<BudgetedMuscle, WeeklyTarget>,
  before: ReadonlyMap<BudgetedMuscle, number>,
  after: ReadonlyMap<BudgetedMuscle, number>,
  taken: number,
): EngineNote[] {
  if (priorities.length === 0) return []

  const changes = priorities.map((muscle) => {
    const from = before.get(muscle) ?? 0
    const to = after.get(muscle) ?? 0
    const name = sentenceStart(muscle)
    if (to > from) return `${name}: ${round(from)} to ${round(to)} weekly sets.`
    return to >= (targets.get(muscle)?.weeklySets ?? 0) - SHORTFALL_TOLERANCE_SETS
      ? `${name}: still ${round(to)} weekly sets, which is already priority volume.`
      : `${name}: still ${round(to)} weekly sets, because no smaller lift for it has room for more.`
  })
  if (taken > 0) {
    changes.push(
      `${taken} set${taken === 1 ? '' : 's'} came off other muscles to pay for it — you cannot raise one muscle for free.`,
    )
  }

  return [{ kind: 'PRIORITY_TRADE', text: changes.join(' ') }]
}

/** What the user's experience changed. The middle answer changes nothing, so it says nothing. */
function experienceNotes(constraints: Constraints, extraSets: number): EngineNote[] {
  if (constraints.experience === 'BEGINNER') {
    return [
      {
        kind: 'EXPERIENCE',
        text: 'You are new to lifting, so there are fewer sets and no week goes closer than 2 reps from failure. Early on, less work still builds strength. Hard lifts such as pull-ups are used only where nothing else fits.',
      },
    ]
  }

  if (constraints.experience === 'ADVANCED') {
    return [
      {
        kind: 'EXPERIENCE',
        text:
          extraSets > 0
            ? `${extraSets} extra smaller-lift set${extraSets === 1 ? '' : 's'} a week for your experience, where the time and the daily limits allow.`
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
    text: `${humanise(shortfall.muscle)} is ${round(shortfall.missingSets)} sets under target. ${shortfall.explanation} ${shortfall.options[0] ?? ''}`.trim(),
  }))
}

function readable(value: string): string {
  return value.toLowerCase().replaceAll('_', ' ')
}

function sentenceStart(muscle: BudgetedMuscle): string {
  const name = readable(muscle)
  return name.charAt(0).toUpperCase() + name.slice(1)
}

function round(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}
