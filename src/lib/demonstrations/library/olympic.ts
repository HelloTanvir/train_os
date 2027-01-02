import type { Muscle } from '@/lib/validation/domain'
import type { Demonstration } from '../draw'
import { block, dumbbell, frame, kettlebell } from '../gear'
import { side, track, type Gear, type SideLift } from '../pose'
import { bar, inBothHands } from '../setups'
import { LEGS, POSTERIOR } from './legs'

/**
 * Lifts that go through several positions in one rep. Each position says where the body is, and
 * the drawing passes through them in turn.
 */

type Spot = readonly [x: number, y: number]
export interface Stage {
  hip: Spot
  lean: number
  /** From the shoulder. */
  elbow: Spot
  hand: Spot
  ankle?: Spot
  foot?: number
  /** The other foot, when the legs split. */
  far?: Spot
  farFoot?: number
}
type Extras = Partial<SideLift>

const FEET = { ankle: [0, -4], far: [2.6, -5.2] } as const

export const through = (
  works: readonly Muscle[],
  stages: readonly Stage[],
  gear: readonly Gear[],
  extra: Extras = {},
) => {
  const all = (value: (stage: Stage) => number) => stages.map(value)
  const spots = (value: (stage: Stage) => Spot) =>
    [all((stage) => value(stage)[0]), all((stage) => value(stage)[1])] as const
  return side({
    works,
    legs: {
      hip: spots(({ hip }) => hip),
      ankle: spots(({ ankle = FEET.ankle }) => ankle),
    },
    foot: all(({ foot = 0 }) => foot),
    farLeg: {
      ankle: spots(({ far, ankle = FEET.ankle }) => far ?? [ankle[0] + 2.6, ankle[1] - 1.2]),
      foot: all(({ farFoot, foot = 0 }) => farFoot ?? foot),
    },
    lean: all(({ lean }) => lean),
    arm: {
      on: 'shoulder',
      elbow: spots(({ elbow }) => elbow),
      hand: spots(({ hand }) => hand),
    },
    tempo: { out: 2.2, back: 2.2 },
    steps: (stages.length - 1) * (stages.length > 8 ? 3 : 4),
    view: { width: 230 },
    gear,
    ...extra,
  })
}

export const STRAIGHT = { elbow: [-1, 18.5], hand: [-2, 35.2] } as const
const RACKED = { elbow: [14, 6.4], hand: [7.4, -4.4] } as const
export const LOCKED = { elbow: [0.6, -18.2], hand: [1, -35] } as const

const FLOOR: Stage = { hip: [-17.4, -34], lean: 60, ...STRAIGHT }
const KNEES: Stage = { hip: [-13, -47], lean: 50, ...STRAIGHT }
const THIGHS: Stage = { hip: [-9, -50], lean: 32, elbow: [0, 18.5], hand: [0, 35.3] }
const HIPS: Stage = { hip: [0, -53.5], lean: 1, elbow: [1, 18.5], hand: [4, 35] }
/** On the toes, shoulders shrugged, the weight still rising. */
const DRIVEN: Stage = {
  hip: [2, -57],
  lean: -5,
  ankle: [-1, -8],
  foot: 24,
  elbow: [0, 18.2],
  hand: [6, 33.4],
}
const PULLED: Stage = { ...DRIVEN, hip: [1, -56], elbow: [-4, 1], hand: [8, 13] }
/** The forearms have turned over and the bar is passing the face. */
const TURNED: Stage = { ...DRIVEN, hip: [-2, -50], lean: 2, elbow: [4, -9], hand: [12, -21] }
const IN_RACK: Stage = { hip: [0, -53.5], lean: 0, ...RACKED }
const CAUGHT_HIGH: Stage = { hip: [-7, -43], lean: 8, ...RACKED }
const CAUGHT_LOW: Stage = { hip: [-10, -21], lean: 12, ...RACKED }
const OVERHEAD: Stage = { hip: [0, -53.5], lean: 0, ...LOCKED }
const UNDER_HIGH: Stage = { hip: [-7, -43], lean: 12, ...LOCKED }
const UNDER_LOW: Stage = { hip: [-10, -20], lean: 16, elbow: [0, -18.3], hand: [-1, -35] }
const DIPPED: Stage = { hip: [-4, -48], lean: 2, ...RACKED }
/** The legs have thrown the weight up and the arms follow. */
const THROWN: Stage = {
  hip: [1, -57],
  lean: 0,
  ankle: [-1, -8],
  foot: 24,
  elbow: [14, -6],
  hand: [7, -20],
}
const SPLIT = {
  hip: [0, -41],
  lean: 0,
  ankle: [20, -4],
  foot: 0,
  far: [-25, -8],
  farFoot: 42,
} as const
const SPLIT_UNDER: Stage = { ...SPLIT, ...LOCKED }
const SPLIT_RACK: Stage = { ...SPLIT, ...RACKED }

const blocks: Gear = () => ({
  back: [block(-2, 26, 17)],
})
const onBlocks = [blocks, bar(11)]
const BAR = [bar()]

const cleanTo = (works: readonly Muscle[], from: readonly Stage[], caught: Stage, gear = BAR) =>
  through(works, [...from, DRIVEN, PULLED, caught, IN_RACK], gear)
const snatchTo = (
  works: readonly Muscle[],
  from: readonly Stage[],
  caught: Stage,
  gear = BAR,
  extra: Extras = {},
) =>
  through(works, [...from, DRIVEN, PULLED, TURNED, caught, OVERHEAD], gear, {
    view: { width: 250 },
    ...extra,
  })

/** From the shoulders to overhead: a dip, a drive, and dropping under it. */
const jerkTo = (works: readonly Muscle[], under: Stage, gear: readonly Gear[], extra?: Extras) =>
  through(works, [IN_RACK, DIPPED, THROWN, under, OVERHEAD], gear, {
    tempo: { out: 2, back: 2 },
    view: { width: 250 },
    ...extra,
  })

/** The same with the weight on the upper back. */
const BEHIND = { elbow: [-9, 9], hand: [-6, -2] } as const
const balance = (stages: readonly Stage[]) =>
  through(LEGS, stages, [bar()], { view: { width: 250 }, tempo: { out: 1.8, back: 2 } })

// Kettlebells swing back between the legs first, and stop on the back of the forearm.
const BACKSWING: Stage = { hip: [-16, -45], lean: 58, elbow: [-7, 17.2], hand: [-15, 32] }
const BETWEEN: Stage = { hip: [-16, -34], lean: 50, elbow: [-3, 18.3], hand: [-5, 34.8] }
const CLOSE: Stage = { ...PULLED, elbow: [-3, 14], hand: [9, 6] }
const HELD = { elbow: [5, 16], hand: [9, 0.4] } as const
const AT_SHOULDER: Stage = { hip: [0, -53.5], lean: -2, ...HELD }
const SOFT: Stage = { hip: [-5, -48], lean: 4, ...HELD }
const KB_DIP: Stage = { hip: [-4, -48], lean: 0, ...HELD }
const KB_DRIVE: Stage = { ...THROWN, elbow: [13, 2], hand: [8, -14] }

const bells = (turns: readonly number[], both: boolean): Gear =>
  both
    ? inBothHands((hand, { p }) => kettlebell(hand, track(turns, p)))
    : ({ hand, p }) => ({ front: [kettlebell(hand, track(turns, p))] })
const FREE = { farArm: { upper: [200, 178], fore: [188, 170] } } as const

const bellClean = (from: readonly Stage[], both: boolean, works: readonly Muscle[] = POSTERIOR) =>
  through(
    works,
    [...from, DRIVEN, CLOSE, SOFT, AT_SHOULDER],
    [bells([...from.map(({ hand }) => -hand[0] * 1.4), 0, -40, -30, -24], both)],
    both ? {} : FREE,
  )
const bellSnatch = (caught: readonly Stage[], both: boolean) =>
  through(
    ['FRONT_DELT', 'HAMSTRINGS', 'GLUTES'],
    [BACKSWING, DRIVEN, { ...PULLED, elbow: [1, 3], hand: [14, -3] }, KB_DRIVE, ...caught],
    [bells([21, 0, -50, -50, 10, 10], both)],
    { view: { width: 250 }, ...(both ? {} : FREE) },
  )
const SHOULDERS = ['FRONT_DELT', 'TRICEPS', 'QUADS'] as const
const bellJerk = (under: Stage, both: boolean) =>
  through(
    SHOULDERS,
    [AT_SHOULDER, KB_DIP, KB_DRIVE, under, OVERHEAD],
    [bells([-24, -24, -10, 10, 10], both)],
    { view: { width: 250 }, tempo: { out: 2, back: 2 }, ...(both ? {} : FREE) },
  )

/** One side goes up while the other goes down. */
const alternatingClean = through(
  POSTERIOR,
  [BACKSWING, { ...KNEES, lean: 26, hip: [-6, -50] }, CLOSE, AT_SHOULDER],
  [
    ({ hand, farHand, p }) => ({
      far: [kettlebell(farHand, track([-24, -30, 0, 4], p))],
      front: [kettlebell(hand, track([21, 0, -40, -24], p))],
    }),
  ],
  {
    steps: 21,
    farArm: {
      on: 'shoulder',
      elbow: [
        [5, 3, 1, 0],
        [16, 17, 18, 18.5],
      ],
      hand: [
        [9, 14, 6, 1],
        [0.4, 20, 33, 35.3],
      ],
    },
  },
)

export const OLYMPIC: Record<string, Demonstration> = {
  clean: cleanTo(POSTERIOR, [FLOOR, KNEES], CAUGHT_LOW),
  'clean-from-blocks': cleanTo(LEGS, [KNEES], CAUGHT_LOW, onBlocks),
  'power-clean': cleanTo(['HAMSTRINGS', 'GLUTES', 'TRAPS'], [FLOOR, KNEES], CAUGHT_HIGH),
  'power-clean-from-blocks': cleanTo(POSTERIOR, [KNEES], CAUGHT_HIGH, onBlocks),
  'hang-clean': cleanTo(LEGS, [HIPS, THIGHS], CAUGHT_LOW),
  'hang-clean-below-the-knees': cleanTo(LEGS, [HIPS, KNEES], CAUGHT_LOW),
  'split-clean': cleanTo(LEGS, [FLOOR, KNEES], SPLIT_RACK),
  'smith-machine-hang-power-clean': cleanTo(POSTERIOR, [THIGHS], CAUGHT_HIGH, [
    () => ({ back: [frame('M8 -1V-118M-4 -1H20')] }),
    bar(),
  ]),
  'dumbbell-clean': cleanTo(POSTERIOR, [HIPS, KNEES], CAUGHT_LOW, [
    inBothHands((hand) => dumbbell(hand)),
  ]),
  'clean-pull': through(LEGS, [FLOOR, KNEES, THIGHS, DRIVEN], BAR),

  snatch: snatchTo(LEGS, [FLOOR, KNEES], UNDER_LOW),
  'snatch-from-blocks': snatchTo(LEGS, [KNEES], UNDER_LOW, onBlocks),
  'power-snatch': snatchTo(POSTERIOR, [FLOOR, KNEES], UNDER_HIGH),
  'power-snatch-from-blocks': snatchTo(LEGS, [KNEES], UNDER_HIGH, onBlocks),
  'hang-snatch': snatchTo(POSTERIOR, [HIPS, THIGHS], UNDER_LOW),
  'hang-snatch-below-knees': snatchTo(POSTERIOR, [HIPS, KNEES], UNDER_LOW),
  'split-snatch': snatchTo(POSTERIOR, [FLOOR, KNEES], SPLIT_UNDER),
  'snatch-pull': through(POSTERIOR, [FLOOR, KNEES, THIGHS, DRIVEN], BAR),
  // No dropping under it: the legs stay straight while the arms take it overhead.
  'muscle-snatch': snatchTo(POSTERIOR, [THIGHS], { ...OVERHEAD, elbow: [6, -15], hand: [7, -31] }),
  'snatch-balance': balance([
    { ...OVERHEAD, ...BEHIND },
    { ...DIPPED, ...BEHIND },
    { ...THROWN, elbow: [5, -7], hand: [-1, -18] },
    UNDER_LOW,
    OVERHEAD,
  ]),
  'heaving-snatch-balance': balance([
    { ...OVERHEAD, ...BEHIND },
    { ...DIPPED, ...BEHIND },
    { ...THROWN, elbow: [5, -7], hand: [-1, -18] },
    UNDER_LOW,
    OVERHEAD,
  ]),

  'power-jerk': jerkTo(LEGS, UNDER_HIGH, BAR),
  'split-jerk': jerkTo(LEGS, SPLIT_UNDER, BAR),
  'squat-jerk': jerkTo(LEGS, UNDER_LOW, BAR),
  // The back foot never moves; the front one steps out as the bar goes up.
  'jerk-balance': through(
    ['FRONT_DELT', 'QUADS', 'GLUTES'],
    [
      { ...RACKED, hip: [-4, -51.6], lean: 0, ankle: [8, -4], far: [-18, -6], farFoot: 20 },
      { ...RACKED, hip: [-5, -47], lean: 0, ankle: [8, -4], far: [-18, -6], farFoot: 24 },
      {
        ...THROWN,
        hip: [-2, -52],
        ankle: [14, -8],
        foot: 0,
        far: [-18, -7],
        farFoot: 30,
      },
      { ...SPLIT_UNDER, far: [-19, -7], farFoot: 40 },
    ],
    BAR,
    { tempo: { out: 1.7, back: 2 }, view: { width: 250 } },
  ),
  'clean-and-jerk': through(
    ['FRONT_DELT', 'QUADS', 'GLUTES', 'HAMSTRINGS'],
    [
      FLOOR,
      THIGHS,
      PULLED,
      CAUGHT_LOW,
      { ...CAUGHT_LOW, hip: [-7, -40], lean: 8 },
      IN_RACK,
      DIPPED,
      THROWN,
      SPLIT_UNDER,
      OVERHEAD,
    ],
    BAR,
    { tempo: { out: 4.2, back: 3 }, view: { width: 250 } },
  ),
  'clean-and-press': through(
    ['FRONT_DELT', 'TRICEPS', 'HAMSTRINGS', 'GLUTES'],
    [
      FLOOR,
      THIGHS,
      PULLED,
      CAUGHT_HIGH,
      { ...IN_RACK, elbow: [10, 9], hand: [8, -5] },
      { ...IN_RACK, elbow: [13, -6], hand: [7, -20] },
      OVERHEAD,
    ],
    BAR,
    { tempo: { out: 3.4, back: 3 }, view: { width: 250 } },
  ),

  'two-arm-kettlebell-clean': bellClean([BETWEEN, BACKSWING], true, [
    'FRONT_DELT',
    'HAMSTRINGS',
    'GLUTES',
  ]),
  'kettlebell-hang-clean': bellClean([HIPS, BACKSWING], false),
  'kettlebell-dead-clean': bellClean([BETWEEN], false),
  'one-arm-kettlebell-clean': bellClean([BETWEEN, BACKSWING], false),
  'alternating-hang-clean': alternatingClean,
  'double-kettlebell-alternating-hang-clean': alternatingClean,
  'double-kettlebell-snatch': bellSnatch([SOFT_UNDER(), OVERHEAD], true),
  'one-arm-kettlebell-snatch': bellSnatch([SOFT_UNDER(), OVERHEAD], false),
  'one-arm-kettlebell-split-snatch': bellSnatch([SPLIT_UNDER, OVERHEAD], false),
  'double-kettlebell-jerk': bellJerk(UNDER_HIGH, true),
  'two-arm-kettlebell-jerk': bellJerk(UNDER_HIGH, true),
  'one-arm-kettlebell-jerk': bellJerk(UNDER_HIGH, false),
  'one-arm-kettlebell-split-jerk': bellJerk(SPLIT_UNDER, false),
  'one-arm-kettlebell-clean-and-jerk': through(
    ['FRONT_DELT', 'HAMSTRINGS', 'GLUTES', 'QUADS'],
    [BACKSWING, DRIVEN, CLOSE, AT_SHOULDER, KB_DIP, KB_DRIVE, UNDER_HIGH, OVERHEAD],
    [bells([21, 0, -40, -24, -24, -10, 10, 10], false)],
    { ...FREE, tempo: { out: 3.4, back: 2.6 }, view: { width: 250 } },
  ),
}

/** A small bend of the knees to meet the weight. */
function SOFT_UNDER(): Stage {
  return { hip: [-5, -47], lean: 6, ...LOCKED }
}
