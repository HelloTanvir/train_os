import { point, shift } from '../body'
import { type Demonstration, LOWERING_FIRST } from '../draw'
import {
  ball,
  band,
  barbell,
  cable,
  dumbbell,
  frame,
  handle,
  kettlebell,
  longBar,
  plate,
  pulley,
  rope,
} from '../gear'
import { curve, side, track, wide, type Gear, type SideLift, type WideLift } from '../pose'
import { DECLINE, ON_DECLINE, declineBench, mat } from '../setups'
import { crunch, hangingRaise, legRaise, rollout } from './abs'
import { bridge } from './legs'
import { FACING } from './presses'

type Extras = Partial<SideLift>
const ABS = ['ABS'] as const
const LOWER_BACK = ['LOWER_BACK', 'GLUTES'] as const
const ACROSS_CHEST = { on: 'trunk', hand: [25, 8], upperLength: 13, foreLength: 12 } as const
const ALONG_THE_FLOOR = { upper: 94, fore: 91 } as const

/** All the way up until the trunk meets the thighs. */
const sitUp = (extra: Extras = {}) =>
  crunch({
    lean: [-90, -18],
    ribs: [-90, 4],
    view: { width: 170, centre: 4 },
    ...extra,
  })
const declineSitUp = (gear: Gear[], extra: Extras = {}) =>
  crunch({
    legs: ON_DECLINE,
    lean: [DECLINE, -22],
    ribs: [DECLINE, 2],
    gear: [declineBench, ...gear],
    view: { width: 190, centre: 8 },
    ...extra,
  })

/** A ball let go of, flying on from where it was thrown. */
export const thrown =
  (release: number, to: readonly [number, number], radius = 7): Gear =>
  ({ hand, p }) => {
    const flown = Math.max(0, (p - release) / (1 - release))
    return { mid: [ball(shift(hand, 2 + to[0] * flown, -3 + to[1] * flown), radius)] }
  }
const supineThrow = (extra: Extras = {}) =>
  sitUp({
    lean: [-90, -74, -36],
    ribs: [-90, -58, -14],
    arm: { upper: [-92, -20, 76], fore: [-90, -16, 74] },
    tempo: { out: 1.1, back: 1.6 },
    view: { width: 220, centre: 22 },
    gear: [mat(-60, 24), thrown(0.72, [52, -10])],
    ...extra,
  })

/** Bending straight to one side from the waist, seen from the front. */
const sideBend = (to: number, extra: Partial<WideLift> & Pick<WideLift, 'arm'>, from = 0) =>
  wide({
    works: ABS,
    ...FACING,
    hip: [[0, -to / 14], -53.4],
    lean: [from, to],
    view: { width: 190 },
    gear: [],
    ...extra,
  })
const ON_HIP = { on: 'shoulder', hand: [1, 27], fold: 1, upperLength: 17, foreLength: 15 } as const

/**
 * One arm stays straight up while the trunk folds over the other side and the free hand goes down
 * the leg.
 */
const windmill = (gear: Gear[], extra: Partial<WideLift> = {}) =>
  wide({
    works: ABS,
    tempo: LOWERING_FIRST,
    hip: [
      [0, -9],
      [-50, -48],
    ],
    lean: [0, 74],
    tilt: [0, 12],
    leg: {
      knee: [
        [11, 7],
        [-27, -26],
      ],
      ankle: [18, -4],
    },
    otherLeg: {
      knee: [
        [11, 16],
        [-27, -26],
      ],
      ankle: [18, -4],
    },
    arm: { upper: [172, 176], fore: [176, 180] },
    otherArm: { upper: 0, fore: 0 },
    view: { width: 220 },
    gear: [({ farHand }) => ({ front: [kettlebell(farHand, 14)] }), ...gear],
    ...extra,
  })

/** On the forearms and toes. */
const ON_FOREARMS = { elbow: [26, -3], hand: [42.6, -3] } as const

const pedal = (from: number, to: number, late = 0) =>
  curve((p) => from + ((to - from) * (1 - Math.cos((p + late) * 2 * Math.PI))) / 2)

export const CORE: Record<string, Demonstration> = {
  'sit-up': sitUp(),
  '3-4-sit-up': sitUp({ lean: [-64, -12], ribs: [-58, 6] }),
  'janda-sit-up': sitUp({ arm: ACROSS_CHEST, tempo: { out: 2.6, back: 2 } }),
  'frog-sit-ups': crunch({
    legs: { hip: [14, -6], thigh: 78, shin: -94, thighLength: 17, shinLength: 11 },
    foot: 0,
  }),
  'otis-up': sitUp({
    arm: {
      on: 'shoulder',
      hand: [
        [5, 11, 2],
        [-10, -16, -35],
      ],
      upperLength: [13, 16, 18.6],
    },
    view: { width: 190, centre: 4 },
    gear: [mat(-32, 24), ({ hand }) => ({ front: [plate(hand, 7)] })],
  }),
  'press-sit-up': declineSitUp([({ hand }) => ({ front: [barbell(hand, 9)] })], {
    arm: {
      on: 'shoulder',
      hand: [
        [10, 12, 3],
        [-9, -18, -35],
      ],
      upperLength: [13, 16, 18.6],
    },
    view: { width: 220, centre: 8 },
  }),
  'weighted-sit-ups-with-bands': declineSitUp(
    [({ hand }) => ({ front: [band(point(-14, -4), hand), handle(hand)] })],
    { arm: { on: 'trunk', hand: [31, 7], upperLength: 12, foreLength: 12 } },
  ),
  'supine-two-arm-overhead-throw': supineThrow(),
  'supine-one-arm-overhead-throw': supineThrow({ farArm: ALONG_THE_FLOOR }),
  'toe-touchers': crunch({
    legs: { hip: [14, -6], thigh: 4, shin: 4 },
    ribs: [-90, -44],
    arm: { upper: [6, 34], fore: [4, 34] },
  }),

  'air-bike': crunch({
    cycle: 2.4,
    legs: { hip: [14, -6], thigh: pedal(-12, 58), shin: pedal(104, 74) },
    farLeg: { thigh: pedal(-12, 58, 0.5), shin: pedal(104, 74, 0.5) },
    lean: -88,
    ribs: curve((p) => -56 + 6 * Math.cos(4 * Math.PI * p)),
    view: { width: 170, centre: 10 },
  }),
  'dead-bug': side({
    works: ABS,
    legs: { hip: [14, -6], thigh: [2, 80], shin: [92, 84] },
    farLeg: { thigh: 2, shin: 92 },
    lean: -90,
    arm: { upper: 2, fore: 0 },
    farArm: { upper: [2, -80], fore: [0, -84] },
    tempo: LOWERING_FIRST,
    view: { width: 180, centre: 6 },
    gear: [mat(-34, 24)],
  }),
  'scissor-kick': legRaise(pedal(84, 48), pedal(86, 50), -90, {
    cycle: 2,
    farLeg: { thigh: pedal(84, 48, 0.5), shin: pedal(86, 50, 0.5) },
  }),
  // Knees in, then legs up, then the hips leave the floor.
  'bottoms-up': legRaise([90, -14, 4, -10], [91, 84, 6, -8], [-90, -98, -96, -122]),
  cocoons: side({
    works: ABS,
    legs: { hip: [8, -6.4], thigh: [90, -4], shin: [91, 104] },
    lean: [-90, -66],
    ribs: [-90, -40],
    arm: { upper: [-90, 62], fore: [-88, 58] },
    view: { width: 190, centre: 2 },
    gear: [mat(-52, 30)],
  }),

  'ab-roller': rollout({ kneel: [0, -4], thigh: [5, 52], shin: -99 }, [58, 93], [27, 83], [], {
    arm: {
      hand: [
        [25.6, 71.6],
        [-8.6, -6],
      ],
      fold: 1,
    },
    foot: 62,
    gear: [mat(-26, 10), ({ hand }) => ({ front: [barbell(hand, 6)] })],
  }),
  // The knees leave the floor until the heels, hips and shoulders are in one line.
  plank: side({
    works: ABS,
    legs: {
      shoulder: [26, -21],
      ankle: [
        [-43, -50.4],
        [-12, -7],
      ],
    },
    foot: [66, 76],
    lean: [82, 84],
    nod: -8,
    arm: ON_FOREARMS,
    tempo: { out: 1, back: 1 },
    view: { width: 160, centre: -2 },
    gear: [mat(-54, 48)],
  }),
  'butt-ups': side({
    works: ABS,
    legs: {
      shoulder: [
        [26, 17],
        [-21, -19.4],
      ],
      ankle: [-50, -7],
    },
    foot: [76, 62],
    lean: [84, 121],
    nod: [-8, 6],
    arm: ON_FOREARMS,
    view: { width: 160, centre: -2 },
    gear: [mat(-54, 48)],
  }),
  'exercise-ball-pull-in': side({
    works: ABS,
    legs: {
      shoulder: [24, -37.4],
      ankle: [
        [-54, -6],
        [-33, -31],
      ],
    },
    foot: [86, 60],
    lean: [86, 110],
    ribs: [86, 88],
    arm: { hand: [26, -2.6] },
    view: { width: 190, centre: -10 },
    gear: [({ ankle }) => ({ back: [ball(shift(ankle, 7, 18 - 1), 13)] })],
  }),
  // One knee comes up beside the elbow while the other leg holds the line.
  'spider-crawl': side({
    works: ABS,
    legs: {
      hip: [-10, -20],
      thigh: [268, 165, 62],
      shin: [254, 262, 252],
      thighLength: [24.6, 15, 24.6],
    },
    farLeg: { ankle: [-53, -8], foot: 78 },
    lean: 84,
    nod: -8,
    arm: { hand: [20, -2.6] },
    view: { width: 170, centre: -8 },
    gear: [],
  }),
  'side-bridge': wide({
    works: ABS,
    hip: [
      [-4, -7],
      [-9, -19],
    ],
    lean: [60, 71],
    tilt: [84, 71],
    leg: {
      knee: [
        [-28, -30],
        [-6, -11],
      ],
      ankle: [-53, -4],
    },
    otherLeg: {
      knee: [
        [28, 30],
        [-10, -15],
      ],
      ankle: [53, -8],
    },
    arm: { on: 'floor', elbow: [25, -3], hand: [36, -2.6] },
    otherArm: { on: 'shoulder', hand: [-1, 26], fold: 1, upperLength: 15, foreLength: 14 },
    view: { width: 160, centre: -6 },
    gear: [mat(-60, 44)],
  }),
  'suspended-fallout': side({
    works: ABS,
    legs: { stand: [-34, -6], shin: [22, 56], thigh: [22, 56] },
    foot: [14, 44],
    lean: [22, 56],
    arm: { upper: [118, 64], fore: [116, 62] },
    view: { width: 230, centre: 6 },
    gear: [
      ({ hand }) => ({
        back: [frame('M-58 -1V-138H46')],
        mid: [rope(point(34, -138), hand)],
        front: [handle(hand)],
      }),
    ],
  }),
  // Hanging, one knee up as the other goes down.
  'wind-sprints': hangingRaise(pedal(182, 74), pedal(190, 172), 0, {
    cycle: 1.8,
    legs: { shoulder: [0, -97], thigh: pedal(182, 74), shin: pedal(192, 176) },
    farLeg: { thigh: pedal(182, 74, 0.5), shin: pedal(192, 176, 0.5) },
    ribs: undefined,
  }),

  'dumbbell-side-bend': sideBend(
    -30,
    {
      arm: { upper: 176, fore: 180 },
      otherArm: ON_HIP,
      gear: [({ hand }) => ({ front: [dumbbell(hand, 90)] })],
    },
    14,
  ),
  'barbell-side-bend': sideBend(34, {
    arm: { upper: [134, 168], fore: [18, 52], upperLength: 15, foreLength: 14 },
    otherArm: { upper: [134, 100], fore: [18, -16], upperLength: 15, foreLength: 14 },
    gear: [
      ({ hand, farHand, lean }) => ({
        back: [longBar(point((hand.x + farHand.x) / 2, (hand.y + farHand.y) / 2), 46, lean, 3)],
      }),
    ],
  }),
  'one-arm-high-pulley-cable-side-bends': sideBend(30, {
    arm: { upper: [168, 198], fore: [22, 52], foreLength: 16 },
    otherArm: ON_HIP,
    view: { width: 200, centre: 18 },
    gear: [
      ({ hand }) => ({
        back: [frame('M76 -1V-112H66M64 -1H88')],
        front: [cable(point(66, -110), hand), pulley(point(66, -110)), handle(hand)],
      }),
    ],
  }),
  // Lying sideways over the ball with the feet braced.
  'weighted-ball-side-bend': wide({
    works: ABS,
    hip: [-8, -24],
    lean: [104, 74],
    tilt: 84,
    leg: { knee: [-28, -13], ankle: [-50, -4] },
    otherLeg: { knee: [30, -18], ankle: [44, -5] },
    arm: { on: 'shoulder', hand: [-9, 10], fold: -1, upperLength: 12, foreLength: 11 },
    otherArm: { on: 'shoulder', hand: [-12, -9], fold: 1, upperLength: 14, foreLength: 13 },
    view: { width: 160, centre: -4 },
    gear: [
      () => ({ back: [ball(point(6, -12.6), 12)] }),
      ({ farHand }) => ({ front: [plate(farHand, 6)] }),
    ],
  }),
  'advanced-kettlebell-windmill': windmill([], {
    arm: { on: 'shoulder', hand: [-2, 20], fold: 1, upperLength: 16, foreLength: 14 },
    order: 'arms behind',
  }),
  'kettlebell-windmill': windmill([]),
  'double-kettlebell-windmill': windmill([({ hand }) => ({ front: [kettlebell(hand)] })]),
  // The bell stays where it is and the body leans away under it until the elbow is straight.
  'bent-press': windmill([], {
    otherArm: {
      on: 'shoulder',
      hand: [
        [7, 8, 0],
        [-9, -18, -35],
      ],
      fold: 1,
      upperLength: [15, 17, 18.6],
    },
  }),
  // The cable pulls sideways, away from the viewer, as the hands go straight out.
  'pallof-press': side({
    works: ABS,
    legs: { stand: [0, -4], shin: 10, thigh: -6 },
    lean: 2,
    arm: { on: 'shoulder', hand: [[12, 33], 11], fold: 1 },
    view: { width: 170, centre: 8 },
    gear: [
      ({ hand }) => ({
        back: [frame('M14 -1V-112M2 -1H26'), pulley(point(14, -72)), cable(point(14, -72), hand)],
        front: [handle(hand)],
      }),
    ],
  }),

  'overhead-slam': slam({ works: ['BACK', 'ABS'] }),
  'one-arm-medicine-ball-slam': slam({ farArm: { upper: [160, 190], fore: [120, 170] } }),

  'lower-back-curl': side({
    works: ['LOWER_BACK', 'ABS'],
    legs: { hip: [-4, -6], thigh: -90, shin: -90 },
    foot: 90,
    lean: [90, 80],
    ribs: [90, 56],
    nod: [-6, -2],
    arm: { upper: [-92, -108], fore: [-90, -104] },
    view: { width: 170, centre: -8 },
    gear: [mat(-60, 40)],
  }),
  superman: side({
    works: LOWER_BACK,
    legs: { hip: [-4, -6], thigh: [-90, -78], shin: [-90, -72] },
    foot: 90,
    lean: [90, 80],
    ribs: [90, 62],
    nod: [-6, -2],
    arm: { upper: [90, 58], fore: [90, 56] },
    view: { width: 190, centre: 2 },
    gear: [mat(-60, 62)],
  }),
  'pelvic-tilt-into-bridge': bridge([], { works: LOWER_BACK }),
}

/** Up tall with the ball overhead, then everything folds to drive it into the floor. */
function slam(extra: Extras) {
  return side({
    works: ABS,
    legs: { stand: [0, -4], shin: [2, 4, 22], thigh: [-1, -10, -58] },
    lean: [-4, 12, 52],
    arm: { upper: [-8, 60, 156], fore: [-20, 64, 164] },
    tempo: { out: 0.9, back: 1.6 },
    view: { width: 220, centre: 10 },
    gear: [
      ({ hand, p }) => {
        const fall = track([0, 0, 0, 0, 1], p)
        return { front: [ball(shift(hand, 2 + 2 * fall, -3 + 9 * fall), 7.4)] }
      },
    ],
    ...extra,
  })
}
