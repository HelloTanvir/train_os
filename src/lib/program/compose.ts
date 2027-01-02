import type { BudgetedMuscle, Experience, MovementPattern, SlotRole } from '@/lib/validation/domain'
import type { Carried } from './carry'
import type { CatalogueExercise } from './catalogue'
import type { Constraints } from './constraints'
import { EXPERIENCE_RULES, isTooHard } from './experience'
import { PATTERN_MUSCLES, ROLE_PRESCRIPTION } from './patterns'
import { fitsAnchorReps } from './rep-range'
import {
  isEligible,
  newSelectionState,
  selectForPattern,
  type SelectionOptions,
  type SelectionState,
} from './select'
import { pairSupersets, type GroupingChoice } from './supersets'
import { estimateSessionSeconds } from './time'
import { dayTemplate, type DayTemplateKey } from './templates'

export interface ComposedSlot {
  order: number
  exercise: CatalogueExercise
  role: SlotRole
  targetSets: number
  repRangeLow: number
  repRangeHigh: number
  restSeconds: number
  supersetGroup: string | null
  hasDropSet: boolean
}

export interface ComposedDay {
  /** The template this day came from during composition, or the day's own name once frozen. */
  key: string
  name: string
  dayIndex: number
  slots: ComposedSlot[]
}

/** A slot below this is not worth the setup; the engine removes it instead. */
export const MIN_SETS_PER_SLOT = 2
/** Above this a single exercise is doing too much of one muscle's weekly work. */
export const MAX_SETS_PER_SLOT = 5
/**
 * Past roughly eight direct sets for one muscle in one session, more sets return very
 * little — the muscle is already as fatigued as it is going to get that day. The surplus is
 * worth more on the muscle's other exposure in the week.
 */
export const MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION = 8

/** A pattern the user's equipment cannot cover, so the slot could not be filled. */
export interface UncoveredPattern {
  dayIndex: number
  pattern: MovementPattern
  role: SlotRole
}

/**
 * What the next block needs to know about the one it replaces. Lifts are ids only, in plan order:
 * it crosses to the browser for the preview, which already holds the catalogue they point into.
 */
export interface PreviousBlock {
  anchorIds: readonly string[]
  accessoryIds: readonly string[]
  /** Lifts that hurt: named by the user lately, or anchors this block lost to joint pain. */
  painfulIds: readonly string[]
  /** What the user's effort answers say about sets. Absent when a block is only being changed. */
  carried?: Carried
}

export function previousBlockOf(
  days: readonly { slots: readonly { role: SlotRole; exercise: { id: string } }[] }[],
  painfulIds: readonly string[] = [],
): PreviousBlock {
  const slots = days.flatMap((day) => day.slots)
  const idsOf = (wanted: readonly { exercise: { id: string } }[]) =>
    wanted.map((slot) => slot.exercise.id)

  return {
    anchorIds: idsOf(slots.filter((slot) => slot.role === 'ANCHOR')),
    accessoryIds: idsOf(slots.filter((slot) => slot.role !== 'ANCHOR')),
    painfulIds,
  }
}

/**
 * Gives the previous block's anchors back to the new week's anchor slots, per day and slot.
 *
 * Matched by movement pattern in plan order, because a pattern can anchor two days: the
 * five-day split benches on both Upper A and Push A. An anchor the user can no longer do, or
 * that the new split has no anchor slot for, is simply not carried. Nor is one that is not
 * trained in an anchor's reps, once a lift that is and that did not hurt can take its place:
 * blocks built before selection checked would otherwise keep a back extension at 4×5–8 for good.
 * A lift too hard for the user goes the same way.
 */
function carryAnchors(
  dayKeys: readonly DayTemplateKey[],
  catalogue: readonly CatalogueExercise[],
  options: SelectionOptions,
  previous: PreviousBlock | undefined,
): (CatalogueExercise | undefined)[][] {
  const remaining = (previous?.anchorIds ?? []).flatMap(
    (id) => catalogue.find((exercise) => exercise.id === id) ?? [],
  )

  const fitsReps = (exercise: CatalogueExercise) => fitsAnchorReps(exercise, options.anchorReps)
  const canDo = (exercise: CatalogueExercise) => !isTooHard(exercise, options.experience)
  const isReplaceable = (pattern: MovementPattern, suits: (lift: CatalogueExercise) => boolean) =>
    catalogue.some(
      (exercise) =>
        isEligible(exercise, pattern, options) &&
        canDo(exercise) &&
        suits(exercise) &&
        !previous?.painfulIds.includes(exercise.id),
    )

  return dayKeys.map((key) =>
    dayTemplate(key).slots.map(({ pattern, role }) => {
      if (role !== 'ANCHOR') return undefined
      const index = remaining.findIndex(
        (exercise) =>
          isEligible(exercise, pattern, options) &&
          (fitsReps(exercise) || !isReplaceable(pattern, fitsReps)) &&
          (canDo(exercise) || !isReplaceable(pattern, canDo)),
      )
      return index === -1 ? undefined : remaining.splice(index, 1)[0]
    }),
  )
}

export function composeDay(
  key: DayTemplateKey,
  dayIndex: number,
  catalogue: readonly CatalogueExercise[],
  state: SelectionState,
  options: SelectionOptions,
  carried: readonly (CatalogueExercise | undefined)[] = [],
  experience: Experience = 'INTERMEDIATE',
): { day: ComposedDay; uncovered: UncoveredPattern[] } {
  const template = dayTemplate(key)
  const slots: ComposedSlot[] = []
  const uncovered: UncoveredPattern[] = []

  for (const [index, templateSlot] of template.slots.entries()) {
    const exercise =
      carried[index] ??
      selectForPattern(templateSlot.pattern, catalogue, state, options, templateSlot.role)

    if (!exercise) {
      uncovered.push({ dayIndex, pattern: templateSlot.pattern, role: templateSlot.role })
      continue
    }

    const isAnchor = templateSlot.role === 'ANCHOR'
    const prescription = {
      ...ROLE_PRESCRIPTION[templateSlot.role],
      ...(isAnchor && options.anchorReps),
    }
    // Some gyms have nothing to load for five. The lift keeps its own reps, not the anchor's.
    const keepsOwnReps = isAnchor && !fitsAnchorReps(exercise, options.anchorReps)
    slots.push({
      order: slots.length,
      exercise,
      role: templateSlot.role,
      targetSets: EXPERIENCE_RULES[experience].setsPerRole[templateSlot.role],
      repRangeLow: keepsOwnReps ? exercise.defaultRepLow : prescription.repLow,
      repRangeHigh: keepsOwnReps ? exercise.defaultRepHigh : prescription.repHigh,
      restSeconds: prescription.restSeconds,
      supersetGroup: null,
      hasDropSet: false,
    })
  }

  return { day: { key, name: template.name, dayIndex, slots }, uncovered }
}

export function composeWeek(
  dayKeys: readonly DayTemplateKey[],
  catalogue: readonly CatalogueExercise[],
  options: SelectionOptions,
  previous?: PreviousBlock,
  experience: Experience = 'INTERMEDIATE',
): { days: ComposedDay[]; uncovered: UncoveredPattern[] } {
  const state = newSelectionState()
  const carried = carryAnchors(dayKeys, catalogue, { ...options, experience }, previous)

  // Reserved before anything is chosen, or an accessory early in the week could take the lift
  // a later day is anchored on.
  for (const exercise of carried.flat()) {
    if (!exercise) continue
    state.used.add(exercise.id)
    if (exercise.isStretchBiased) {
      state.stretchCovered.add(PATTERN_MUSCLES[exercise.movementPattern].primary)
    }
  }

  const selection: SelectionOptions = {
    ...options,
    previousIds: new Set(previous ? [...previous.anchorIds, ...previous.accessoryIds] : []),
    painfulIds: new Set(previous?.painfulIds ?? []),
    experience,
  }
  const days: ComposedDay[] = []
  const uncovered: UncoveredPattern[] = []

  dayKeys.forEach((key, dayIndex) => {
    const composed = composeDay(
      key,
      dayIndex,
      catalogue,
      state,
      selection,
      carried[dayIndex],
      experience,
    )
    days.push(composed.day)
    uncovered.push(...composed.uncovered)
  })

  return { days, uncovered }
}

export function directSets(day: ComposedDay, muscle: BudgetedMuscle): number {
  return day.slots
    .filter((slot) => slot.exercise.primaryMuscle === muscle)
    .reduce((total, slot) => total + slot.targetSets, 0)
}

/** Where a set went when the per-session cap pushed it out. */
export interface RedistributedSet {
  muscle: BudgetedMuscle
  fromDayIndex: number
  toDayIndex: number | null
  sets: number
  /**
   * The slot that took the set. Kept so the caller can check, after the clock has had its
   * turn, whether the destination is still in the plan — the cap runs before the trim, and
   * the trim is entitled to delete the very slot the cap just handed sets to.
   */
  destination?: ComposedSlot | undefined
}

/**
 * Applies the per-session cap and moves the surplus to the muscle's other exposure.
 *
 * Reduction comes off the bottom of the session, isolation before secondary, and never off
 * an anchor: the anchor is the lift the block's progression is measured on, and changing its
 * set count mid-block makes the comparison meaningless. A slot that would fall below
 * MIN_SETS_PER_SLOT is left there rather than reduced further — a one-set slot costs the
 * same setup as a two-set one and returns half as much.
 *
 * Surplus that has nowhere to go is reported with `toDayIndex: null`. It shows up in the
 * volume ledger as a shortfall, which is the honest outcome: the week does not have room.
 */
export function capDirectSetsPerSession(
  days: ComposedDay[],
  muscles: readonly BudgetedMuscle[],
): RedistributedSet[] {
  const moves: RedistributedSet[] = []

  for (const day of days) {
    for (const muscle of muscles) {
      let over = directSets(day, muscle) - MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION
      if (over <= 0) continue

      const reducible = day.slots
        .filter((slot) => slot.exercise.primaryMuscle === muscle && slot.role !== 'ANCHOR')
        .sort((a, b) => roleWeight(a.role) - roleWeight(b.role) || b.order - a.order)

      for (const slot of reducible) {
        while (over > 0 && slot.targetSets > MIN_SETS_PER_SLOT) {
          slot.targetSets -= 1
          over -= 1
          moves.push(place(days, day, muscle, 1))
        }
        if (over <= 0) break
      }
    }
  }

  return mergeMoves(moves)
}

/** Isolation gives up sets before secondary does. */
function roleWeight(role: SlotRole): number {
  return role === 'ISOLATION' ? 0 : role === 'SECONDARY' ? 1 : 2
}

/**
 * Finds a home for one displaced set on another day, preferring the day that is furthest
 * from the cap and the cheapest slot on it.
 */
function place(
  days: ComposedDay[],
  from: ComposedDay,
  muscle: BudgetedMuscle,
  sets: number,
): RedistributedSet {
  const candidates = days
    .filter((day) => day !== from)
    .filter((day) => directSets(day, muscle) < MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION)
    .sort((a, b) => directSets(a, muscle) - directSets(b, muscle))

  for (const day of candidates) {
    const slot = day.slots
      .filter(
        (candidate) =>
          candidate.exercise.primaryMuscle === muscle &&
          candidate.role !== 'ANCHOR' &&
          candidate.targetSets < MAX_SETS_PER_SLOT,
      )
      .sort((a, b) => roleWeight(a.role) - roleWeight(b.role))[0]

    if (slot) {
      slot.targetSets += sets
      return {
        muscle,
        fromDayIndex: from.dayIndex,
        toDayIndex: day.dayIndex,
        sets,
        destination: slot,
      }
    }
  }

  return { muscle, fromDayIndex: from.dayIndex, toDayIndex: null, sets }
}

function mergeMoves(moves: readonly RedistributedSet[]): RedistributedSet[] {
  const merged = new Map<string, RedistributedSet>()

  for (const move of moves) {
    const key = `${move.muscle}:${move.fromDayIndex}:${move.toDayIndex}:${move.destination?.exercise.id ?? ''}`
    const existing = merged.get(key)
    if (existing) existing.sets += move.sets
    else merged.set(key, { ...move })
  }

  return [...merged.values()]
}

/**
 * Rewrites the cap's report against what survived the clock.
 *
 * The cap decides where surplus goes before the trim runs, and the trim then removes slots
 * from the bottom — including, often, the isolation slot that just received the surplus. Left
 * alone, the program would report "some quads volume moved to its second session" while that
 * session had in fact ended up with less quads work than if the cap had never run, and the
 * day it came from had given the sets up for nothing.
 *
 * A move whose destination is gone is not a move. It is reported as what it actually was:
 * volume the week had no room for.
 */
export function reconcileRedistribution(
  days: readonly ComposedDay[],
  moves: readonly RedistributedSet[],
): RedistributedSet[] {
  const surviving = new Set(days.flatMap((day) => day.slots))

  return moves.map(({ destination, ...move }) =>
    destination && !surviving.has(destination) ? { ...move, toDayIndex: null } : move,
  )
}

/** A slot the time budget could not fit. */
export interface TrimmedSlot {
  dayIndex: number
  exerciseName: string
  pattern: MovementPattern
  role: SlotRole
}

/**
 * Cuts a session down to the time available, from the bottom and never from the top.
 *
 * Whatever sits at the front of a session accrues the most strength progress, so the
 * compounds stay and the isolation goes. Pairing is recomputed on every pass, because
 * removing a slot can free its partner to pair with something else — and a pair that fits
 * is a slot that does not have to be cut.
 */
export function trimToTimeBudget(
  days: ComposedDay[],
  limits: Pick<Constraints, 'sessionMinutes'> & GroupingChoice,
): TrimmedSlot[] {
  const budgetSeconds = limits.sessionMinutes * 60
  const trimmed: TrimmedSlot[] = []

  for (const day of days) {
    for (;;) {
      pairSupersets(day.slots, limits)
      if (estimateSessionSeconds(day.slots) <= budgetSeconds) break

      const reversed = [...day.slots].reverse()
      const victim =
        reversed.find((slot) => slot.role === 'ISOLATION') ??
        reversed.find((slot) => slot.role === 'SECONDARY')

      if (!victim) break

      day.slots.splice(day.slots.indexOf(victim), 1)
      day.slots.forEach((slot, index) => {
        slot.order = index
      })

      trimmed.push({
        dayIndex: day.dayIndex,
        exerciseName: victim.exercise.name,
        pattern: victim.exercise.movementPattern,
        role: victim.role,
      })
    }
  }

  return trimmed
}
