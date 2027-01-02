import { point, shift, step } from '../body'
import { type Demonstration, LOWERING_FIRST } from '../draw'
import { barbell, dumbbell, dumbbellEnd, frame, handle, lever, pad } from '../gear'
import { endOn, side, type Gear, type SideLift, type Track } from '../pose'
import {
  DECLINE,
  FLAT,
  INCLINE,
  ON_BENCH,
  ON_DECLINE,
  ON_INCLINE,
  SEATED,
  STANDING,
  bar,
  benchEnd,
  cableFrom,
  declineBench,
  dumbbells,
  flatBench,
  inBothHands,
  inHand,
  inclineBench,
  oneDumbbell,
  stool,
} from '../setups'
import { benchPress, pushUp } from './presses'

type Extras = Partial<SideLift>
const WORKS = ['TRICEPS'] as const
const RESTING = { upper: 181, fore: 177 } as const

/** Only the elbows move: the upper arm stays at one angle. */
export const extension = (
  legs: SideLift['legs'],
  lean: number,
  upper: Track,
  fore: Track,
  gear: Gear[],
  extra: Extras = {},
) => side({ works: WORKS, legs, lean, arm: { upper, fore }, gear, ...extra })

const pushdown = (gear: Gear[] = [], extra: Extras = {}) =>
  extension(STANDING, 7, 180, [78, 172], [cableFrom(26, -112), ...gear], {
    view: { width: 200, centre: 8 },
    ...extra,
  })

/** Lying on a bench, lowering toward or past the forehead. */
export const lying = (bench: 'flat' | 'incline' | 'decline', gear: Gear[], extra: Extras = {}) => {
  const [legs, lean, support] = {
    flat: [ON_BENCH, FLAT, flatBench] as const,
    incline: [ON_INCLINE, INCLINE, inclineBench] as const,
    decline: [ON_DECLINE, DECLINE, declineBench] as const,
  }[bench]
  return extension(legs, lean, [-8, -20], [-8, -130], [support, ...gear], {
    tempo: LOWERING_FIRST,
    view: { width: bench === 'incline' ? 190 : 170, centre: 6 },
    ...extra,
  })
}

/** From past the head: the forearm folds across the chest. */
const acrossTheChest: Demonstration = endOn({
  works: WORKS,
  tempo: LOWERING_FIRST,
  height: -33,
  faceUp: true,
  legs: 'beside',
  arm: { upper: [2, -2], fore: [0, -106] },
  otherArm: { upper: 150, fore: 205 },
  rests: 'arm',
  gear: [benchEnd, oneDumbbell],
})

export const overhead = (legs: SideLift['legs'], gear: Gear[], extra: Extras = {}) =>
  extension(legs, -2, 6, [-142, 4], gear, { view: { width: 220 }, ...extra })

/** A dumbbell hung from both palms, so it always points at the floor. */
const hung = inHand((hand, { p }) => dumbbell(shift(hand, 0, 4 - 5 * p), 90))

export const upright = inHand((hand) => dumbbell(shift(hand, 0, -3), 90))
const kicked = inHand((hand) => dumbbell(hand))

/** Bent over, the upper arm along the trunk, straightening the elbow behind. */
const kickback = (legs: SideLift['legs'], lean: number, gear: Gear[], extra: Extras = {}) =>
  extension(legs, lean, -(180 - lean) + 4, [-184, -(180 - lean) + 2], gear, {
    view: { width: 170 },
    ...extra,
  })
const BENT = { stand: [0, -4], shin: 6, thigh: -34 } as const

const parallelBars: Gear = () => ({ back: [frame('M-34 -1V-64H22M22 -64V-1M-42 -1H34')] })

/** The hands stay on the bars, the trunk upright, the elbows going straight back. */
export const dip = (lean: readonly [number, number], extra: Extras = {}) =>
  side({
    works: WORKS,
    tempo: LOWERING_FIRST,
    legs: {
      shoulder: [
        [6, 8],
        [-100, -82],
      ],
      thigh: 182,
      shin: 252,
    },
    foot: 80,
    lean,
    arm: { hand: [3, -66], fold: -1 },
    view: { width: 200, centre: -2 },
    gear: [parallelBars],
    ...extra,
  })

/** Hands on a bench behind, heels out in front. */
export const benchDip = (gear: Gear[] = [], extra: Extras = {}) =>
  side({
    works: WORKS,
    tempo: LOWERING_FIRST,
    legs: {
      hip: [
        [0, 2],
        [-30, -15],
      ],
      ankle: [47, -24],
    },
    foot: -50,
    lean: [-2, 2],
    arm: { hand: [-9, -24.6], fold: -1 },
    view: { width: 160, centre: 14 },
    gear: [
      () => ({
        back: [
          frame('M-32 -1V-18M-14 -1V-18M42 -1V-14M58 -1V-14'),
          pad(point(-36, -20.4), point(-10, -20.4)),
          pad(point(40, -16.4), point(60, -16.4)),
        ],
      }),
      ...gear,
    ],
    ...extra,
  })

export const TRICEPS: Record<string, Demonstration> = {
  'bench-dips': benchDip(),
  'triceps-pushdown': pushdown(),
  'triceps-pushdown-rope-attachment': pushdown(),
  'triceps-pushdown-v-bar-attachment': pushdown(),
  'reverse-grip-triceps-pushdown': pushdown(),
  'cable-one-arm-tricep-extension': pushdown([], { farArm: RESTING }),
  'cable-incline-triceps-extension': extension(
    ON_INCLINE,
    INCLINE,
    [-4, 4],
    [-118, 14],
    [inclineBench, cableFrom(-82, -84)],
    { view: { width: 210, centre: -18 } },
  ),
  'cable-lying-triceps-extension': extension(
    ON_BENCH,
    FLAT,
    -14,
    [-124, -14],
    [flatBench, cableFrom(-76, -60)],
    { view: { width: 200, centre: -12 } },
  ),
  'low-cable-triceps-extension': extension(
    ON_BENCH,
    FLAT,
    -10,
    [-132, -8],
    [flatBench, cableFrom(-76, -10)],
    { view: { width: 200, centre: -12 } },
  ),
  'kneeling-cable-triceps-extension': extension(
    { kneel: [-16, -4], thigh: 2, shin: -94 },
    80,
    92,
    [-22, 90],
    [
      () => ({
        back: [frame('M26 -1V-16M14 -1H38')],
        mid: [pad(point(12, -18.4), point(40, -18.4))],
      }),
      cableFrom(-60, -84),
    ],
    { view: { width: 190, centre: 2 } },
  ),
  'machine-triceps-extension': extension(
    SEATED,
    0,
    106,
    [-12, 106],
    [
      stool,
      ({ shoulder, elbow, hand }) => ({
        back: [frame('M-24 -1H40M34 -1V-44L24 -50')],
        mid: [pad(step(shoulder, 124, 13), step(shoulder, 117, 24)), lever(elbow, hand)],
        front: [handle(hand)],
      }),
    ],
    { view: { width: 170, centre: 4 } },
  ),
  'dip-machine': side({
    works: WORKS,
    legs: SEATED,
    lean: 8,
    arm: {
      on: 'shoulder',
      hand: [
        [3, 5],
        [15, 34.6],
      ],
      fold: 1,
    },
    view: { width: 170, centre: 4 },
    gear: [
      stool,
      ({ hand }) => ({
        back: [frame('M-24 -1H46M40 -1V-46')],
        mid: [lever(point(40, -46), hand)],
        front: [handle(hand)],
      }),
    ],
  }),
  'dips-triceps-version': dip([5, 9]),

  'close-grip-barbell-bench-press': benchPress('flat', {
    low: [16, 9],
    gear: [bar()],
    works: WORKS,
  }),
  'close-grip-ez-bar-press': benchPress('flat', { low: [17, 9], gear: [bar(9)], works: WORKS }),
  'close-grip-dumbbell-press': benchPress('flat', { low: [18, 8], gear: [upright], works: WORKS }),
  'close-grip-push-up-off-of-a-dumbbell': pushUp({
    works: WORKS,
    hands: 8,
    gear: [() => ({ front: [dumbbellEnd(point(35, -4.6))], far: [dumbbellEnd(point(38, -5.6))] })],
  }),
  'incline-push-up-close-grip': pushUp({
    works: WORKS,
    hands: 40,
    gear: [() => ({ back: [frame('M34 -1V-100M24 -1H44')], front: [barbell(point(26, -39), 2)] })],
  }),

  'lying-triceps-press': lying('flat', [bar(8)]),
  'lying-close-grip-barbell-triceps-press-to-chin': lying('flat', [bar(8)], {
    arm: { upper: [0, 6], fore: [0, -116] },
  }),
  'lying-close-grip-barbell-triceps-extension-behind-the-head': lying('flat', [bar(8)], {
    arm: { upper: [-14, -42], fore: [-14, -152] },
  }),
  'lying-dumbbell-tricep-extension': lying('flat', [inBothHands((hand) => dumbbell(hand))]),
  'dumbbell-tricep-extension-pronated-grip': lying('flat', [dumbbells]),
  'one-arm-pronated-dumbbell-triceps-extension': acrossTheChest,
  'one-arm-supinated-dumbbell-triceps-extension': acrossTheChest,
  'incline-barbell-triceps-extension': lying('incline', [bar(8)], {
    arm: { upper: [0, -14], fore: [0, -128] },
  }),
  'decline-close-grip-bench-to-skull-crusher': lying('decline', [bar(9)]),
  'decline-dumbbell-triceps-extension': lying('decline', [inBothHands((hand) => dumbbell(hand))]),
  'decline-ez-bar-triceps-extension': lying('decline', [bar(8)]),

  'seated-triceps-press': overhead(SEATED, [stool, hung], { view: { width: 190 } }),
  'dumbbell-one-arm-triceps-extension': overhead(SEATED, [stool, oneDumbbell], {
    farArm: { hand: [6, -33], fold: 1 },
    view: { width: 190 },
  }),
  'standing-dumbbell-triceps-extension': overhead(STANDING, [hung], { view: { width: 230 } }),
  'standing-one-arm-dumbbell-triceps-extension': overhead(STANDING, [oneDumbbell], {
    farArm: RESTING,
    view: { width: 230 },
  }),
  'standing-overhead-barbell-triceps-extension': overhead(STANDING, [bar(9)], {
    view: { width: 230 },
  }),
  'cable-rope-overhead-triceps-extension': overhead(STANDING, [cableFrom(-46, -10)], {
    view: { width: 230 },
  }),
  'triceps-overhead-extension-with-rope': overhead(STANDING, [cableFrom(-46, -10)], {
    view: { width: 230 },
  }),
  'standing-low-pulley-one-arm-triceps-extension': overhead(STANDING, [cableFrom(-46, -10)], {
    farArm: RESTING,
    view: { width: 230 },
  }),

  'tricep-dumbbell-kickback': kickback(
    { hip: [-14, -51], ankle: [-28, -4] },
    76,
    [
      () => ({
        back: [frame('M-34 -1V-21M22 -1V-21'), pad(point(-38, -22.6), point(28, -22.6))],
      }),
      kicked,
    ],
    {
      farLeg: { thigh: 170, shin: -92 },
      farArm: { hand: [19, -26.4] },
    },
  ),
  'standing-bent-over-one-arm-dumbbell-triceps-extension': kickback(BENT, 70, [kicked], {
    farArm: { hand: [13, -31], fold: 1 },
  }),
  'standing-bent-over-two-arm-dumbbell-triceps-extension': kickback(BENT, 70, [
    inBothHands((hand) => dumbbell(hand)),
  ]),
  'seated-bent-over-one-arm-dumbbell-triceps-extension': kickback(SEATED, 66, [stool, kicked], {
    farArm: { hand: [20, -20], fold: 1 },
    view: { width: 150, centre: -2 },
  }),
  'seated-bent-over-two-arm-dumbbell-triceps-extension': kickback(
    SEATED,
    66,
    [stool, inBothHands((hand) => dumbbell(hand))],
    { view: { width: 150, centre: -2 } },
  ),
}
