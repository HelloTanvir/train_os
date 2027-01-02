import { point, shift, step } from '../body'
import { type Demonstration, LIFTING_FIRST, LOWERING_FIRST } from '../draw'
import {
  ball,
  barbell,
  block,
  chain,
  dumbbell,
  frame,
  lever,
  longBar,
  pad,
  plate,
  roller,
} from '../gear'
import { HINGES as OWN_HINGES } from '../lifts/hinges'
import { reversed, side, wide, type Gear } from '../pose'
import {
  STANDING,
  bar,
  barOnBack,
  cableFrom,
  dumbbells,
  flatBench,
  handsOnBackBar,
  levered,
  mat,
  stool,
} from '../setups'
import { LOW_PULLEY, curl, incline, inclineSeat, preacher, standing } from './curls'
import { floorPress, pushPress } from './kettlebells'
import { FLOOR_PULL, LEGS, STIFF, calfRaise, goodMorning, hinge, squat } from './legs'
import { FACING, benchPress, flatDumbbells, fly, highBenchEnd } from './presses'
import { widePulldown } from './pulls'
import { hammers } from '../setups'

const PRESSING = ['TRICEPS', 'CHEST'] as const
const DEADLIFT = { ...FLOOR_PULL, works: ['LOWER_BACK', 'GLUTES', 'HAMSTRINGS'] } as const

/** A frame around the lifter, with a plate at each corner. */
const rickshaw: Gear = ({ hand }) => ({
  back: [barbell(shift(hand, -34, 6), 9), barbell(shift(hand, 34, 6), 9)],
  front: [lever(shift(hand, -38, 1), shift(hand, 38, 1))],
})
/** Hammer grip, when the two arms take turns. */
const ownHammers: Gear = ({ hand, farHand, p }) => ({
  far: [dumbbell(farHand, -70 + 152 * p)],
  front: [dumbbell(hand, 82 - 152 * p)],
})
const rack: Gear = () => ({ back: [frame('M-30 -1V-70M-30 -62h5')] })
/** What the bar stops on, on the chest or on the rack. */
const board: Gear = ({ hip }) => ({
  front: [pad(step(step(hip, -92, 12), -2, 9), step(step(hip, -92, 25), -2, 9), 6)],
})

/** Both hands at the sides of a body that bends forward over its own hips. */
const backRaise = (gear: Gear[], lean: readonly [number, number]) =>
  side({
    works: ['LOWER_BACK', 'GLUTES', 'HAMSTRINGS'],
    tempo: LOWERING_FIRST,
    legs: { hip: [-4, -34], thigh: -90, shin: -90 },
    foot: 90,
    lean,
    arm: { on: 'trunk', hand: [24, 8], upperLength: 13, foreLength: 14 },
    view: { width: 170, centre: -16 },
    gear,
  })

export const STRENGTH: Record<string, Demonstration> = {
  'barbell-deadlift': { ...OWN_HINGES['conventional-deadlift'], works: DEADLIFT.works },
  'axle-deadlift': hinge(DEADLIFT, [bar()]),
  'clean-deadlift': hinge({ shin: 22, thigh: 80, lean: 52, works: ['HAMSTRINGS', 'GLUTES'] }, [
    bar(),
  ]),
  'deficit-deadlift': hinge({ shin: 20, thigh: 82, lean: 64, works: DEADLIFT.works, foot: 5 }, [
    () => ({ back: [block(-12, 14, 5)] }),
    bar(),
  ]),
  'snatch-deadlift': wide({
    works: ['HAMSTRINGS', 'GLUTES', 'QUADS'],
    hip: [0, [-26, -51]],
    depth: [0.76, 1],
    leg: {
      knee: [
        [14, 8],
        [-26.6, -28],
      ],
      ankle: [10, -4],
    },
    arm: {
      hand: [
        [26, 27],
        [-13.5, -45.4],
      ],
      fold: -1,
    },
    head: [0, [-8, -10.5]],
    order: 'legs in front',
    view: { width: 180 },
    gear: [({ hand }) => ({ front: [longBar(point(0, hand.y), 48, 0, 12.8)] })],
  }),
  'trap-bar-deadlift': hinge({ shin: 26, thigh: 80, lean: 42, works: LEGS, x: [3, 2] }, [bar()]),
  'car-deadlift': hinge(
    { shin: 24, thigh: 74, lean: 42, works: LEGS, x: [3, 3] },
    [levered(point(78, -6), 'M70 -1V-6H90')],
    { view: { width: 200, centre: 16 } },
  ),
  'rickshaw-deadlift': hinge({ shin: 24, thigh: 70, lean: 42, works: LEGS, x: [2, 2] }, [rickshaw]),
  'rack-pulls': hinge(
    { shin: 8, thigh: 42, lean: 46, works: ['LOWER_BACK', 'GLUTES', 'HAMSTRINGS'] },
    [() => ({ back: [frame('M-4 -24H22M14 -1V-24')] }), bar(11)],
  ),
  'romanian-deadlift-from-deficit': reversed(
    hinge({ ...STIFF, thigh: 34, shin: 4, lean: 84, x: [6, 6.4], foot: 8 }, [
      () => ({ back: [block(-12, 14, 8)] }),
      bar(),
    ]),
  ),
  'stiff-leg-barbell-good-morning': goodMorning([], { works: ['LOWER_BACK', 'HAMSTRINGS'] }),
  'seated-good-mornings': side({
    works: ['LOWER_BACK', 'GLUTES'],
    tempo: LOWERING_FIRST,
    legs: { hip: [-10, -29], ankle: [12, -4] },
    lean: [6, 66],
    arm: handsOnBackBar,
    view: { width: 170, centre: 4 },
    gear: [stool, barOnBack],
  }),
  'hyperextensions-back-extensions': {
    ...OWN_HINGES['back-extension'],
    works: ['LOWER_BACK', 'GLUTES', 'HAMSTRINGS'],
  },
  'hyperextensions-with-no-hyperextension-bench': backRaise(
    [
      () => ({
        back: [
          frame('M-50 -1V-24M-8 -1V-24M-58 -1H-42M-16 -1H0'),
          pad(point(-58, -26), point(-4, -26)),
        ],
        mid: [roller(point(-46, -39))],
      }),
    ],
    [90, 142],
  ),
  'weighted-ball-hyperextension': side({
    works: ['LOWER_BACK', 'GLUTES'],
    legs: { kneel: [-14, -4], thigh: [14, 8], shin: -96 },
    foot: 70,
    lean: [88, 12],
    ribs: [116, 8],
    arm: { on: 'trunk', hand: [22, 9], upperLength: 13, foreLength: 14 },
    view: { width: 150, centre: 4 },
    gear: [
      mat(-44, 40),
      () => ({ back: [ball(point(10, -11.6), 11)] }),
      ({ hand }) => ({ front: [plate(hand, 7)] }),
    ],
  }),

  'frankenstein-squat': squat('front', {
    shin: 36,
    thigh: 100,
    arm: { upper: 84, fore: 84 },
  }),
  'front-squat-clean-grip': squat('front', { shin: 36, thigh: 100 }),
  'olympic-squat': squat('back', { shin: 38, thigh: 112 }),
  'overhead-squat': squat('none', {
    shin: 38,
    thigh: 108,
    over: 3,
    arm: { upper: [0, -8], fore: [0, -6] },
    view: { width: 230 },
    gear: [bar()],
  }),
  'jefferson-squats': side({
    works: LEGS,
    legs: {
      hip: [
        [-5, 0],
        [-24, -51],
      ],
      ankle: [14, -4],
    },
    farLeg: { ankle: [-14, -5.2] },
    lean: [30, 2],
    arm: {
      hand: [
        [15, 11],
        [-14, -48],
      ],
    },
    farArm: {
      hand: [
        [7, -7],
        [-15, -49],
      ],
      fold: 1,
    },
    view: { width: 190 },
    gear: [({ hand }) => ({ mid: [longBar(point(1, hand.y), 46, 0, 12.8)] })],
  }),
  // The trunk stays upright and the knees travel forward: a short dip, not a squat.
  'jerk-dip-squat': squat('front', { shin: 24, thigh: 26, lean: [0, 1] }),
  'sit-squats': squat('none', {
    shin: 22,
    thigh: 62,
    arm: { on: 'shoulder', hand: [34, 2] },
  }),
  'zercher-squats': squat('none', {
    shin: 34,
    thigh: 100,
    over: 1,
    arm: { upper: 156, fore: 38, foreLength: 15 },
    gear: [({ elbow }) => ({ front: [barbell(shift(elbow, 3.4, -2.6))] })],
  }),
  'weighted-squat': squat('none', {
    legs: { stand: [0, -28], shin: [3, 34], thigh: [-3, -100] },
    shin: 34,
    thigh: 100,
    arm: { on: 'shoulder', hand: [34, 2] },
    view: { width: 220 },
    gear: [
      () => ({
        back: [frame('M-20 -1V-20M20 -1V-20M-28 -1H-12M12 -1H28')],
        mid: [pad(point(-28, -21.6), point(28, -21.6), 5)],
      }),
      ({ hip }) => ({
        far: [chain(hip, shift(hip, 2, 15)), plate(shift(hip, 2, 19), 7)],
      }),
    ],
  }),
  // One foot stays on the box and does all the work.
  'single-leg-high-box-squat': side({
    works: LEGS,
    tempo: LOWERING_FIRST,
    legs: { stand: [2, -26], shin: [3, 32], thigh: [-3, -72] },
    farLeg: { thigh: [182, 176], shin: [184, 184], foot: 10 },
    lean: [2, 26],
    arm: {
      hand: [
        [26, 24],
        [-106, -92],
      ],
    },
    view: { width: 250, centre: 6 },
    gear: [
      () => ({ back: [frame('M32 -1V-148M20 -1H44'), block(-4, 24, 22)] }),
      ({ hand }) => ({ mid: [lever(point(31, -146), hand)] }),
    ],
  }),

  'push-press': pushPress([bar()]),
  'push-press-behind-the-neck': pushPress([bar()], {
    on: 'shoulder',
    hand: [
      [-6, -6, -6, -6, -4, -2, 0],
      [-4, -4, -5, -9, -17, -26, -35],
    ],
    upperLength: [13, 13, 13, 16, 18.6],
  }),

  'bench-press-powerlifting': benchPress('flat', {
    low: [17, 10],
    gear: [rack, bar()],
    works: PRESSING,
  }),
  'board-press': benchPress('flat', { low: [18, 15], gear: [rack, board, bar()], works: PRESSING }),
  'pin-presses': reversed(
    benchPress('flat', {
      low: [18, 15],
      gear: [() => ({ back: [frame('M-10 -44H30M34 -1V-50M34 -44H30')] }), bar()],
      works: PRESSING,
    }),
    LIFTING_FIRST,
  ),
  'reverse-triceps-bench-press': benchPress('flat', {
    low: [14, 9],
    gear: [bar()],
    works: PRESSING,
    elbowsOut: false,
  }),
  'jm-press': benchPress('flat', {
    low: [30, 11],
    gear: [bar()],
    works: PRESSING,
    arm: {
      upper: [0, 48],
      fore: [0, -62],
    },
  }),
  // Elbows out, the dumbbells come down to the chest and go back up.
  'tate-press': fly(
    {
      works: ['TRICEPS'],
      gear: [highBenchEnd, flatDumbbells],
      arm: { upper: [8, 62], fore: [-22, -98] },
    },
    -47,
  ),
  'dumbbell-floor-press': reversed(floorPress([dumbbells], { works: PRESSING })),
  'floor-press': reversed(floorPress([bar()], { works: PRESSING })),
  'floor-press-with-chains': reversed(
    floorPress([({ hand }) => ({ front: [chain(hand, point(hand.x, -1))] }), bar()], {
      works: PRESSING,
    }),
  ),
  'one-arm-floor-press': floorPress([bar(3)], {
    works: PRESSING,
    legs: { hip: [14, -6], thigh: 90, shin: 91 },
    farArm: { upper: 96, fore: 92 },
    view: { width: 170, centre: 14 },
  }),
  'svend-press': side({
    works: ['CHEST', 'FRONT_DELT'],
    legs: STANDING,
    lean: 0,
    arm: {
      on: 'shoulder',
      hand: [
        [11, 34],
        [8, 4],
      ],
      upperLength: [13, 18.6],
    },
    view: { width: 190, centre: 10 },
    gear: [({ hand }) => ({ front: [plate(shift(hand, 3, 0), 7)] })],
  }),
  'incline-dumbbell-flyes-with-a-twist': fly({ gear: [highBenchEnd, flatDumbbells] }, -47),

  'straight-arm-pulldown': side({
    works: ['BACK'],
    legs: STANDING,
    lean: 6,
    arm: { upper: [84, 166], fore: [82, 164] },
    view: { width: 210, centre: 12 },
    gear: [cableFrom(44, -114)],
  }),
  'rope-straight-arm-pulldown': side({
    works: ['BACK'],
    legs: { stand: [0, -4], shin: 6, thigh: -14 },
    lean: [30, 20],
    arm: { upper: [70, 172], fore: [68, 168] },
    view: { width: 210, centre: 12 },
    gear: [cableFrom(46, -114)],
  }),
  'wide-grip-pulldown-behind-the-neck': widePulldown([18, -29], [22, -3], 34),
  // The elbows stay bent while the bar travels over the head.
  'bent-arm-barbell-pullover': side({
    works: ['BACK', 'CHEST'],
    tempo: LOWERING_FIRST,
    legs: { hip: [28.4, -31.5], thigh: 82, shin: 194 },
    lean: -92,
    arm: { upper: [22, -96], fore: [-34, -142] },
    view: { width: 190, centre: 2 },
    gear: [flatBench, bar(9)],
  }),

  'alternate-hammer-curl': curl({
    ...standing,
    farArm: { upper: 182, fore: [22, 174] },
    gear: [ownHammers],
  }),
  'hammer-curls': curl({ ...standing, gear: [hammers] }),
  // From the front, where the weight can be seen crossing to the other shoulder.
  'cross-body-hammer-curl': wide({
    works: ['BICEPS'],
    ...FACING,
    arm: {
      on: 'shoulder',
      elbow: [1, 18.4],
      hand: [
        [1.5, -3, -10.6],
        [35, 21, 6],
      ],
    },
    otherArm: { upper: 177, fore: 179 },
    rests: 'arm',
    view: { width: 190 },
    gear: [
      ({ hand, farHand, p }) => ({
        front: [dumbbell(farHand, 90), dumbbell(hand, 90 - 50 * p)],
      }),
    ],
  }),
  'incline-hammer-curls': incline({ gear: [inclineSeat, hammers] }),
  'preacher-hammer-dumbbell-curl': preacher([hammers]),
  'cable-hammer-curls-rope-attachment': curl({ ...standing, gear: [LOW_PULLEY] }),
  'standing-dumbbell-reverse-curl': curl({ ...standing, gear: [dumbbells] }),
  'reverse-plate-curls': curl({
    ...standing,
    gear: [({ hand }) => ({ front: [plate(shift(hand, 2, 1), 8)] })],
  }),
  'donkey-calf-raises': calfRaise(
    { hand: [43, -44], fold: 1 },
    [() => ({ back: [frame('M44 -1V-38M34 -1H54'), pad(point(38, -40), point(50, -40))] })],
    { lean: 78 },
  ),
}
