import {
  JOINT_LOAD_FIELD,
  type BudgetedMuscle,
  type Experience,
  type Joint,
  type JointLoads,
  type SlotRole,
} from '@/lib/validation/domain'
import type { CatalogueExercise, SwapCandidate } from './catalogue'
import {
  MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION,
  MAX_SETS_PER_SLOT,
  MIN_SETS_PER_SLOT,
} from './compose'
import { isTooHard } from './experience'
import { overlapsRepRange, repRangeGap, repsAfterSwap } from './rep-range'

/**
 * The minimum a slot must expose to be adjustable: everything this module actually reads,
 * and nothing more. Constraining to the full ComposedSlot would force every caller to select
 * columns the adjustment does not look at.
 */
export interface AdjustableSlot {
  order: number
  role: SlotRole
  targetSets: number
  exercise: { primaryMuscle: string }
}

/** What the frozen plan becomes once this week's adjustments are applied to it. */
export type AdjustedSlot<S extends AdjustableSlot = AdjustableSlot> = S & {
  /** What the program says, before autoregulation. Shown alongside so the change is visible. */
  plannedSets: number
}

/**
 * Applies autoregulation's per-muscle set deltas to a day.
 *
 * Returns a new set of slots rather than mutating: the program itself is frozen, and the
 * whole reason adjustments live in their own table is so the planned number and the adapted
 * number are both still readable. Overwriting one with the other would throw away exactly
 * what the insights view exists to show.
 *
 * Anchors are never adjusted. Their set count is the constant that makes the block's load
 * progression comparable week to week.
 */
export function applyVolumeAdjustments<S extends AdjustableSlot>(
  day: { slots: readonly S[] },
  deltas: ReadonlyMap<BudgetedMuscle, number>,
): AdjustedSlot<S>[] {
  const slots: AdjustedSlot<S>[] = day.slots.map((slot) => ({
    ...slot,
    plannedSets: slot.targetSets,
  }))

  for (const [muscle, delta] of deltas) {
    if (delta === 0) continue

    const affected = slots
      .filter((slot) => slot.exercise.primaryMuscle === muscle && slot.role !== 'ANCHOR')
      .sort((a, b) => (a.role === b.role ? a.order - b.order : a.role === 'ISOLATION' ? -1 : 1))

    let remaining = Math.abs(delta)

    for (const slot of affected) {
      while (remaining > 0) {
        if (delta > 0) {
          const wouldExceedSlot = slot.targetSets >= MAX_SETS_PER_SLOT
          const wouldExceedSession =
            directSets(slots, muscle) >= MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION
          if (wouldExceedSlot || wouldExceedSession) break
          slot.targetSets += 1
        } else {
          if (slot.targetSets <= MIN_SETS_PER_SLOT) break
          slot.targetSets -= 1
        }
        remaining -= 1
      }
      if (remaining === 0) break
    }
  }

  return slots
}

function directSets(
  slots: readonly { exercise: { primaryMuscle: string }; targetSets: number }[],
  muscle: BudgetedMuscle,
): number {
  return slots
    .filter((slot) => slot.exercise.primaryMuscle === muscle)
    .reduce((total, slot) => total + slot.targetSets, 0)
}

/** What choosing a replacement for a slot depends on. */
export interface SwappableSlot {
  repRangeLow: number
  repRangeHigh: number
  exercise: CatalogueExercise
}

/**
 * A less tiring exercise for the same slot, for when feedback reports real joint pain.
 *
 * Same movement pattern, *same target muscle*, lower fatigue cost, and not the one that hurt.
 *
 * The muscle requirement is not obvious and matters more than the rest. HINGE alone spans a
 * Romanian deadlift (hamstrings), a conventional deadlift (back) and a back extension
 * (glutes), so matching on pattern only turned a sore-kneed lifter's four hamstring sets into
 * four glute sets — while the carried-over ledger went on reporting hamstrings at target. A
 * swap for joint pain is meant to change how a muscle is trained, not which one.
 *
 * It steps down to the nearest cheaper level that has a lift, not to the cheapest, so a bench
 * press becomes a dumbbell press and only a second report makes it a machine press. The lift
 * must be one that is trained in the slot's rep range: the slot keeps its 5–8, and a flye is
 * not something to load for five. Only a slot of 3–5 changes its reps, see `repsAfterSwap`.
 *
 * Fatigue is not joint stress. This finds a lift that asks less of the user overall, which is
 * all there is to go on when nobody knows which joint hurt; `chooseGentlerLift` uses the joint.
 *
 * Returns null when there is nothing gentler, which is honest: the alternative is swapping
 * for the sake of swapping and calling it a fix.
 */
export function findLowerFatigueVariant(
  slot: SwappableSlot,
  catalogue: readonly SwapCandidate[],
  availableEquipment: ReadonlySet<CatalogueExercise['equipment']>,
): SwapCandidate | null {
  const gentler = substitutesFor(slot, catalogue, availableEquipment)
    .filter((candidate) => candidate.fatigueCost < slot.exercise.fatigueCost)
    .sort((a, b) => bySlotFit(a, b, slot))

  return gentler[0] ?? null
}

/** How many lifts a slot offers for one day. */
const MAX_ALTERNATIVES = 6

/**
 * Lifts to do instead of a slot's own for one day, because its machine is taken.
 *
 * The same lifts a joint-pain swap picks from, in another order: hand-written ones first, then
 * ones that can be loaded, or four kinds of push-up crowd out the dumbbell presses, then ones that
 * need different equipment, since that is what is taken, then the closest in effort.
 */
export function alternativesFor(
  slot: SwappableSlot,
  catalogue: readonly CatalogueExercise[],
  availableEquipment: ReadonlySet<CatalogueExercise['equipment']>,
): CatalogueExercise[] {
  const { equipment, fatigueCost } = slot.exercise
  const effortGap = (lift: CatalogueExercise) => Math.abs(lift.fatigueCost - fatigueCost)

  return substitutesFor(slot, catalogue, availableEquipment)
    .sort(
      (a, b) =>
        Number(a.source === 'IMPORTED') - Number(b.source === 'IMPORTED') ||
        Number(a.equipment === 'BODYWEIGHT') - Number(b.equipment === 'BODYWEIGHT') ||
        Number(a.equipment === equipment) - Number(b.equipment === equipment) ||
        effortGap(a) - effortGap(b) ||
        repRangeGap(a, slot.repRangeLow, slot.repRangeHigh) -
          repRangeGap(b, slot.repRangeLow, slot.repRangeHigh) ||
        (a.slug < b.slug ? -1 : 1),
    )
    .slice(0, MAX_ALTERNATIVES)
}

/** Lifts that train the same muscle through the same movement, in the reps the slot would ask of them. */
function substitutesFor<Lift extends CatalogueExercise>(
  slot: SwappableSlot,
  catalogue: readonly Lift[],
  availableEquipment: ReadonlySet<CatalogueExercise['equipment']>,
): Lift[] {
  const current = slot.exercise
  return catalogue.filter((candidate) => {
    const { repRangeLow, repRangeHigh } = repsAfterSwap(slot, candidate)
    return (
      candidate.id !== current.id &&
      candidate.movementPattern === current.movementPattern &&
      candidate.primaryMuscle === current.primaryMuscle &&
      overlapsRepRange(candidate, repRangeLow, repRangeHigh) &&
      availableEquipment.has(candidate.equipment)
    )
  })
}

/** The substitute that keeps the slot heaviest first, then the one that suits it best. */
function bySlotFit(a: SwapCandidate, b: SwapCandidate, slot: SwappableSlot): number {
  return (
    b.fatigueCost - a.fatigueCost ||
    // Cost ties are common, and slug order alone put a bodyweight squat ahead of a hack
    // squat: a lift that cannot be loaded for the slot goes last, then an uncurated one.
    Number(a.equipment === 'BODYWEIGHT') - Number(b.equipment === 'BODYWEIGHT') ||
    Number(a.source === 'IMPORTED') - Number(b.source === 'IMPORTED') ||
    repRangeGap(a, slot.repRangeLow, slot.repRangeHigh) -
      repRangeGap(b, slot.repRangeLow, slot.repRangeHigh) ||
    (a.slug < b.slug ? -1 : 1)
  )
}

/** Why a lift was swapped or kept, which is what the finish sheet has to explain. */
export type LiftSwapOutcome =
  /** Replaced by a lift that asks less of the joint that hurts. */
  | 'SPARES_JOINT'
  /** Replaced by a less tiring lift, with no claim about the joint. */
  | 'LESS_TIRING'
  /** Kept: it asks little of the joint that hurts. */
  | 'NOT_INVOLVED'
  /** Kept: it may well be the problem, and there is nothing gentler to offer. */
  | 'NOTHING_GENTLER'

/** What joint pain does to one lift. `to` is null when the lift stays. */
export interface LiftSwap {
  from: CatalogueExercise
  to: CatalogueExercise | null
  outcome: LiftSwapOutcome
}

/** What pain in one joint would do to a day. */
export interface JointPainPlan<Swap = LiftSwap> {
  /** Every lift on the day, for the user to say which ones hurt. */
  named: Swap[]
  /** For a user who is not sure which lift hurt. Anchors only: accessories are not guessed at. */
  guessed: Swap[]
}

/**
 * Every lift on a day, with the gentler one that would replace it.
 *
 * The finish sheet shows this and the server applies it, so the sheet cannot promise a swap
 * the server then finds it has no lift for.
 *
 * A new lifter gets a lift that is too hard only when nothing else spares the joint as well as it
 * does, or nothing else is gentler at all.
 */
export function planJointPainSwaps(
  slots: readonly (SwappableSlot & { role: SlotRole })[],
  catalogue: readonly SwapCandidate[],
  availableEquipment: ReadonlySet<CatalogueExercise['equipment']>,
  joint: Joint | null,
  experience?: Experience,
): JointPainPlan {
  const gentlerLift = (slot: SwappableSlot, isNamed: boolean) => {
    const choose = (from: readonly SwapCandidate[]) =>
      chooseGentlerLift(slot, from, availableEquipment, joint, isNamed)
    const suitable = choose(
      catalogue.filter((lift) => lift.id === slot.exercise.id || !isTooHard(lift, experience)),
    )
    if (suitable.outcome === 'SPARES_JOINT') return suitable
    const any = choose(catalogue)
    return any.outcome === 'SPARES_JOINT' || !suitable.to ? any : suitable
  }
  const plan = (chosen: typeof slots, isNamed: boolean): LiftSwap[] =>
    chosen.map((slot) => ({
      from: slot.exercise,
      ...gentlerLift(slot, isNamed),
    }))

  return {
    named: plan(slots, true),
    guessed: plan(
      slots.filter((slot) => slot.role === 'ANCHOR'),
      false,
    ),
  }
}

/**
 * The part of a plan the user's answer picks out. No lift named means they were not sure, and
 * then a lift replaced for the day is not blamed: whatever hurt, it was not that.
 */
export function swapsFor<Swap>(
  plan: JointPainPlan<Swap>,
  painfulIds: readonly string[],
  replacedIds: readonly string[],
  idOf: (swap: Swap) => string,
): readonly Swap[] {
  return painfulIds.length > 0
    ? plan.named.filter((swap) => painfulIds.includes(idOf(swap)))
    : plan.guessed.filter((swap) => !replacedIds.includes(idOf(swap)))
}

/** Planned lifts whose sets were all done as another lift. A slot with no sets is not one. */
export function replacedLifts(
  slots: readonly { plannedId: string; performedIds: readonly string[] }[],
): string[] {
  return slots.flatMap(({ plannedId, performedIds }) =>
    performedIds.length > 0 && !performedIds.includes(plannedId) ? [plannedId] : [],
  )
}

/** A joint load that is no reason to change the lift. */
const LITTLE_LOAD = 1

/**
 * Whether a lift could be behind pain the user could not place. Not knowing never clears one: with
 * no joint named any lift could be, and so could a lift nobody has scored.
 */
export function mayHaveHurt(loads: JointLoads, joint: Joint | null): boolean {
  const load = joint && loads[JOINT_LOAD_FIELD[joint]]
  return !load || load > LITTLE_LOAD
}

/**
 * What to do with one lift, given the joint that hurts.
 *
 * The joint decides first: a lift that asks little of it stays, and otherwise the lift that
 * asks least of it wins, so long as it is no more tiring than the one it replaces. Only when
 * nothing asks less of the joint does fatigue decide, and then never in favour of a lift that
 * asks more of it — with a barbell and bodyweight, that rule used to answer a sore shoulder
 * by turning a bench press into a dip.
 *
 * With no joint named, or a lift nobody has scored, there is only fatigue to go on. An
 * unscored substitute is never offered for a named joint: unknown is not gentle.
 *
 * A lift the user named is never waved off as uninvolved. They felt it, and the score is only
 * a judgement.
 */
export function chooseGentlerLift(
  slot: SwappableSlot,
  catalogue: readonly SwapCandidate[],
  availableEquipment: ReadonlySet<CatalogueExercise['equipment']>,
  joint: Joint | null,
  isNamed: boolean,
): Pick<LiftSwap, 'to' | 'outcome'> {
  const field = joint && JOINT_LOAD_FIELD[joint]
  const load = field && catalogue.find((entry) => entry.id === slot.exercise.id)?.[field]
  if (!field || !load) return lessTiring(slot, catalogue, availableEquipment)
  if (load <= LITTLE_LOAD && !isNamed) return { to: null, outcome: 'NOT_INVOLVED' }

  const loadOf = (candidate: SwapCandidate) => candidate[field] ?? Infinity
  const kinder = substitutesFor(slot, catalogue, availableEquipment)
    .filter(
      (candidate) => loadOf(candidate) < load && candidate.fatigueCost <= slot.exercise.fatigueCost,
    )
    .sort((a, b) => loadOf(a) - loadOf(b) || bySlotFit(a, b, slot))
  if (kinder[0]) return { to: kinder[0], outcome: 'SPARES_JOINT' }

  const noWorse = catalogue.filter((candidate) => loadOf(candidate) <= load)
  return lessTiring(slot, noWorse, availableEquipment)
}

function lessTiring(
  slot: SwappableSlot,
  catalogue: readonly SwapCandidate[],
  availableEquipment: ReadonlySet<CatalogueExercise['equipment']>,
): Pick<LiftSwap, 'to' | 'outcome'> {
  const to = findLowerFatigueVariant(slot, catalogue, availableEquipment)
  return { to, outcome: to ? 'LESS_TIRING' : 'NOTHING_GENTLER' }
}
