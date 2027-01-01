import {
  fittingLoad,
  loadToRepeat,
  nearestLoad,
  nextLoad,
  type LoadSource,
} from '@/lib/training/load'
import type { Experience } from '@/lib/validation/domain'
import { EXPERIENCE_RULES } from './experience'
import { BLOCK_WEEKS } from './generate'
import { loadReductionFor } from './missed'

export interface WeekPrescription {
  /** One-based, matching how the block is talked about. */
  weekIndex: number
  rirLow: number
  rirHigh: number
  /** "2 RIR", "0-1 RIR", "Deload". */
  label: string
  isDeload: boolean
}

/**
 * The block's ramp: load stays where it is and effort climbs, then the last week halves the
 * volume while the loads stay put.
 *
 * Keeping load fixed through the deload is the part people get wrong. Dropping the weight
 * as well turns a deload into detraining — the point is to shed fatigue while keeping the
 * skill and the tension the block has been building.
 */
const WEEKS: readonly WeekPrescription[] = [
  { weekIndex: 1, rirLow: 3, rirHigh: 3, label: '3 RIR', isDeload: false },
  { weekIndex: 2, rirLow: 2, rirHigh: 2, label: '2 RIR', isDeload: false },
  { weekIndex: 3, rirLow: 2, rirHigh: 2, label: '2 RIR', isDeload: false },
  { weekIndex: 4, rirLow: 1, rirHigh: 1, label: '1 RIR', isDeload: false },
  { weekIndex: 5, rirLow: 0, rirHigh: 1, label: '0-1 RIR', isDeload: false },
  { weekIndex: 6, rirLow: 3, rirHigh: 4, label: 'Deload', isDeload: true },
]

export const DELOAD_WEEKS = WEEKS.filter((week) => week.isDeload).map((week) => week.weekIndex)

/** The ramp, stopping short of failure for a lifter whose experience asks for it. */
export function blockWeeks(experience: Experience): readonly WeekPrescription[] {
  const { minimumRir } = EXPERIENCE_RULES[experience]
  return WEEKS.map((week) =>
    week.rirLow >= minimumRir
      ? week
      : {
          ...week,
          rirLow: minimumRir,
          rirHigh: Math.max(week.rirHigh, minimumRir),
          label: `${minimumRir} RIR`,
        },
  )
}

/** The week's effort in words, as an instruction for every set. */
export function effortText({ rirLow, rirHigh }: WeekPrescription): string {
  const reps = rirLow === rirHigh ? `${rirHigh}` : `${rirLow}-${rirHigh}`
  return `Stop each set with ${reps} ${rirHigh === 1 ? 'rep' : 'reps'} left`
}

function clampWeek(weekIndex: number): number {
  return Math.min(Math.max(weekIndex, 1), BLOCK_WEEKS)
}

export function isDeloadWeek(weekIndex: number): boolean {
  return DELOAD_WEEKS.includes(clampWeek(weekIndex))
}

export function weekPrescription(weekIndex: number, experience: Experience): WeekPrescription {
  const week = blockWeeks(experience)[clampWeek(weekIndex) - 1]
  if (!week) throw new Error(`No prescription for week ${weekIndex}.`)
  return week
}

/** Deload volume, rounded up so a three-set slot becomes two rather than one. */
export function setsForWeek(targetSets: number, weekIndex: number): number {
  return isDeloadWeek(weekIndex) ? Math.max(1, Math.ceil(targetSets / 2)) : targetSets
}

export interface PerformedSet {
  weight: number
  reps: number
  rir: number
}

export type ProgressionAction = 'ADD_LOAD' | 'LOWER_LOAD' | 'ADD_REPS' | 'HOLD'

export interface ProgressionVerdict {
  action: ProgressionAction
  /** Present only when the load changes, or when last session's sets were not all at it. */
  nextWeight?: number
  /** The rep count to aim for next session. */
  nextRepTarget: number
  reason: string
}

/** Why a lift is held after joint pain: the user named it, or was not sure which lift it was. */
export type PainLink = 'NAMED' | 'POSSIBLE'

const PAIN_REASON: Record<PainLink, string> = {
  NAMED: 'This lift hurt last time, so nothing goes up. Skip it if it still hurts.',
  POSSIBLE:
    'You had joint pain last time and this lift may be why, so nothing goes up. Skip it if it hurts.',
}

export interface ProgressionInput extends LoadSource {
  /** Last session's working sets, in the order they were performed. */
  sets: readonly PerformedSet[]
  /** How many sets *that* session asked for. Fewer performed means the range was not filled. */
  prescribedSets: number
  /** The longest stretch without any training since that session, in days. */
  daysAway: number
  /** How this lift is tied to joint pain reported after that session, if it is. */
  painLastTime: PainLink | null
  repRangeLow: number
  repRangeHigh: number
  /** The week being prescribed for, which is not always the week the sets were done in. */
  week: WeekPrescription
}

/**
 * Double progression.
 *
 * Reps climb inside the range at a fixed load until every set reaches the top of the range;
 * only then does the load go up, and the reps drop back to the bottom. Adding load before the
 * range is filled means never actually accumulating reps at a given weight, which is what
 * makes progression unreadable.
 *
 * "Every set" is deliberate. One set at the top of the range and three below it is not a
 * session that earned more weight.
 *
 * Effort is not part of that test. It used to be, and it refused the lifters who needed the
 * increase most: a set that reaches the top of the range with reps to spare is a weight that is
 * too light, and the first set of four always has more in reserve than the last.
 */
export function progressExercise(performed: ProgressionInput): ProgressionVerdict {
  // Sets added on top of the prescription are a bonus. A tired or lighter one at the end must not
  // hold back a load the asked-for sets have earned.
  const { sets, prescribedSets } = performed
  const input = {
    ...performed,
    sets: prescribedSets > 0 ? sets.slice(0, prescribedSets) : sets,
  }
  const settled = settledSets(input)
  const judged = settled ? { ...input, sets: settled.sets } : input
  const verdict = settled ? { nextWeight: settled.weight, ...judge(judged) } : judge(judged)

  return atGymWeight(
    judged,
    loadReductionFor(input.daysAway) > 0 && judged.sets.length > 0
      ? afterBreak(judged, verdict)
      : verdict,
  )
}

/**
 * The verdict, on a weight the gym has. Staying at the same weight names one only when last
 * session's is not on the list, as when the list was filled in after it.
 */
function atGymWeight(input: ProgressionInput, verdict: ProgressionVerdict): ProgressionVerdict {
  const weights = input.sets.map((set) => set.weight)
  const isMissing = weights.some((weight) => loadToRepeat(weight, input) !== weight)
  const weight = verdict.nextWeight ?? (isMissing ? Math.min(...weights) : undefined)
  if (weight === undefined) return verdict

  const nextWeight = loadToRepeat(weight, input)
  if (nextWeight === weight) return { ...verdict, nextWeight }
  return {
    ...verdict,
    action: 'HOLD',
    nextWeight,
    // What the verdict said was about the other weight. Pain still has to be said.
    reason: input.painLastTime
      ? verdict.reason
      : `Your gym has no ${weight} ${input.unit.toLowerCase()}, so this is the next one down.`,
  }
}

/**
 * The first session of a lift after a long break: lighter than where it was left, whatever that
 * session had earned. The session after it is judged like any other.
 */
function afterBreak(input: ProgressionInput, verdict: ProgressionVerdict): ProgressionVerdict {
  const { sets, repRangeLow, daysAway, painLastTime } = input
  const lifted = Math.min(...sets.map((set) => set.weight))
  const left = verdict.action === 'ADD_LOAD' ? lifted : (verdict.nextWeight ?? lifted)
  const reduced = nearestLoad(left * (1 - loadReductionFor(daysAway) / 100), input)
  // The nearest step, so light dumbbells keep their weight instead of losing a quarter of it.
  const isLighter = reduced > 0 && reduced < left
  const away = `You were away ${Math.floor(daysAway / 7)} weeks, so`

  return {
    action: isLighter ? 'LOWER_LOAD' : 'HOLD',
    nextWeight: isLighter ? reduced : left,
    nextRepTarget: repRangeLow,
    reason: [
      isLighter
        ? `${away} this starts lighter than where you left off.`
        : `${away} start at the bottom of the range and see how it feels.`,
      painLastTime && PAIN_REASON[painLastTime],
    ]
      .filter(Boolean)
      .join(' '),
  }
}

/**
 * The sets at the weight a session ended on, when the lifter moved there to find one that fits.
 *
 * That is what finding the weight of a new lift looks like: 40, then 60, 60. So does coming down
 * from one that was too heavy: 42.5 for too few reps, then 40, 40. Judged whole, the sets do not
 * share a weight, and next session would open on the first one again.
 *
 * Null when the weight only fell from a load that filled the range, which is a drop set or a tired
 * last one, and when no set filled the range, which leaves the load to come down.
 */
function settledSets({
  sets,
  repRangeLow,
}: ProgressionInput): { weight: number; sets: PerformedSet[] } | null {
  const last = sets.at(-1)
  if (!last || sets.every((set) => set.reps < repRangeLow)) return null

  const rose = sets.some((set, index) => set.weight > (sets[index - 1]?.weight ?? set.weight))
  const heavier = sets.filter((set) => set.weight > last.weight)
  const cameDown = heavier.length > 0 && heavier.every((set) => set.reps < repRangeLow)
  if (!rose && !cameDown) return null

  return { weight: last.weight, sets: sets.filter((set) => set.weight === last.weight) }
}

function judge(input: ProgressionInput): ProgressionVerdict {
  const { sets, repRangeLow, repRangeHigh, week } = input
  if (sets.length === 0) {
    return {
      action: 'HOLD',
      nextRepTarget: repRangeLow,
      reason: 'Nothing logged for this lift last time.',
    }
  }

  // The deload sheds fatigue through volume. Whatever last week earned waits for the next block.
  if (week.isDeload) {
    return {
      action: 'HOLD',
      nextRepTarget: repRangeLow,
      reason: 'Easy week. Same weight, fewer sets, and stop well short of your limit.',
    }
  }

  const lowerWeight = lighterLoad(input)
  if (lowerWeight !== null) {
    return {
      action: 'LOWER_LOAD',
      nextWeight: lowerWeight,
      nextRepTarget: repRangeLow,
      reason: `Every set came in under ${repRangeLow} reps, so the weight comes down to one that fits the range.`,
    }
  }

  const lowestReps = Math.min(...sets.map((set) => set.reps))

  if (input.painLastTime) {
    return {
      action: 'HOLD',
      nextRepTarget: Math.min(Math.max(lowestReps, repRangeLow), repRangeHigh),
      reason: PAIN_REASON[input.painLastTime],
    }
  }

  const weights = sets.map((set) => set.weight)
  const workingLoad = Math.min(...weights)
  /*
   * Double progression compares like with like, so every set has to have been at the same
   * load. A drop set — 100kg then 60kg then 60kg, all at the top of the range — used to read
   * as "every set filled the range" and add load off the 100kg top set, prescribing a weight
   * the lifter had managed exactly once.
   */
  const oneLoadThroughout = weights.every((weight) => weight === workingLoad)
  const performedEnough = sets.length >= input.prescribedSets

  if (lowestReps >= repRangeHigh) {
    if (!oneLoadThroughout) {
      return {
        action: 'HOLD',
        nextRepTarget: repRangeHigh,
        reason: `The sets were not all at the same weight, so there is nothing to compare. Run ${workingLoad} across every set first.`,
      }
    }
    if (!performedEnough) {
      return {
        action: 'HOLD',
        nextRepTarget: repRangeHigh,
        reason: `${sets.length} of ${input.prescribedSets} sets logged at this weight. The load moves when the whole prescription is filled.`,
      }
    }
    const increase = nextLoad(sets, { reps: repRangeLow, rir: week.rirHigh }, input)
    if (increase.weight === null) return moreReps(input, lowestReps, increase.heavier)
    return {
      action: 'ADD_LOAD',
      nextWeight: increase.weight,
      nextRepTarget: repRangeLow,
      reason:
        sets.length === 1
          ? `Your set hit ${repRangeHigh} reps, so the load goes up and the reps reset.`
          : `All ${sets.length} sets hit ${repRangeHigh} reps, so the load goes up and the reps reset.`,
    }
  }

  if (lowestReps < repRangeLow) {
    return {
      action: 'HOLD',
      nextRepTarget: repRangeLow,
      reason: `A set came in under ${repRangeLow} reps. Same weight again until the range is clean.`,
    }
  }

  return {
    action: 'ADD_REPS',
    nextRepTarget: Math.min(lowestReps + 1, repRangeHigh),
    reason: `Same weight, one more rep where you can. The load moves when every set reaches ${repRangeHigh}.`,
  }
}

/** Past this a set is long rather than heavy, so the target stops climbing. A product choice. */
const MOST_REPS = 30

/** The range is filled, but the gym has no next weight, or none the sets say would fit yet. */
function moreReps(
  { unit, repRangeLow }: ProgressionInput,
  lowestReps: number,
  heavier: number | null,
): ProgressionVerdict {
  const why =
    heavier === null
      ? 'This is the heaviest your gym has'
      : `The next weight your gym has is ${heavier} ${unit.toLowerCase()}, too big a jump to still get ${repRangeLow} reps`
  return lowestReps >= MOST_REPS
    ? { action: 'HOLD', nextRepTarget: MOST_REPS, reason: `${why}. Same weight and reps again.` }
    : {
        action: 'ADD_REPS',
        nextRepTarget: lowestReps + 1,
        reason: `${why}. Keep this weight and go past ${lowestReps} reps.`,
      }
}

/**
 * The load to come down to when even the best set missed the range, or null when the load is
 * not the problem.
 *
 * Sized from the best set's estimated max, because a weight that allowed three reps of a
 * five-rep minimum is usually more than one plate too heavy. Reps left in reserve count, so a
 * set stopped early at a load that does fit the range changes nothing.
 */
function lighterLoad(input: ProgressionInput): number | null {
  const { sets, repRangeLow, week } = input
  if (!sets.every((set) => set.reps < repRangeLow)) return null

  const weights = sets.map((set) => set.weight)
  const target = { reps: repRangeLow, rir: week.rirHigh }
  const fitting = Math.max(...sets.map((set) => fittingLoad(set, target, input)))
  // Never above a load the lifter already dropped to and still missed the range with.
  const next = Math.min(fitting, ...weights)

  return next < Math.max(...weights) ? next : null
}
