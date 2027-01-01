import type { Equipment, Muscle } from '@/lib/validation/domain'
import type { SessionSlotView } from './session-slots'

/** A lift the user can add to a workout, with just enough to log it when there is no signal. */
export interface LiftOption {
  id: string
  name: string
  muscle: Muscle
  equipment: Equipment
  repRangeLow: number
  repRangeHigh: number
}

/** What an added lift asks for: a usual amount for a smaller lift. The user stops when they like. */
export const EXTRA_LIFT_SETS = 3
export const EXTRA_LIFT_REST_SECONDS = 90

const PREFIX = 'extra:'

/** The place on screen of a lift no plan has. Its sets are saved without a slot. */
export function extraSlotId(exerciseId: string): string {
  return `${PREFIX}${exerciseId}`
}

export function isExtraSlot(slotId: string): boolean {
  return slotId.startsWith(PREFIX)
}

/** The lift with no history or guide, until the server fills them in. */
export function bareExtraSlot(
  { id, name, muscle, equipment, repRangeLow, repRangeHigh }: LiftOption,
  { targetRir, unit, gym }: Pick<SessionSlotView, 'targetRir' | 'unit' | 'gym'>,
): SessionSlotView {
  return {
    slotId: extraSlotId(id),
    exerciseId: id,
    name,
    role: 'ISOLATION',
    muscle,
    isUnilateral: false,
    equipment,
    repRangeLow,
    repRangeHigh,
    targetRir,
    unit,
    gym,
    targetSets: EXTRA_LIFT_SETS,
    restSeconds: EXTRA_LIFT_REST_SECONDS,
    supersetGroup: null,
    hasDropSet: false,
    loggedDrops: [],
    canDrop: false,
    joints: {
      kneeLoad: null,
      hipLoad: null,
      lowerBackLoad: null,
      shoulderLoad: null,
      elbowLoad: null,
      wristLoad: null,
    },
    note: null,
    history: null,
    warmup: null,
    guide: {
      name,
      summary: '',
      demonstration: null,
      content: { steps: [], cues: [], commonMistakes: [] },
    },
    progression: null,
    previous: [],
    personalBest: null,
    alternatives: [],
    logged: [],
  }
}
