import { point, shift } from '../body'
import { type Demonstration, LOWERING_FIRST } from '../draw'
import { kettlebell, dumbbell } from '../gear'
import {
  side,
  wide,
  type Frame,
  type Gear,
  type SideLift,
  type Track,
  type WideLift,
} from '../pose'
import { STANDING, inBothHands, mat } from '../setups'
import { squat } from './legs'
import { bentRow } from './pulls'
import { frontPress, overheadPress } from './presses'
import { lunge } from './legs'
import { overhead } from './triceps'

const RESTING = { upper: 181, fore: 177 } as const
const hanging = inBothHands((hand) => kettlebell(hand))
const oneHanging: Gear = ({ hand }) => ({ front: [kettlebell(hand)] })
/** Racked, the bell rests on the back of the forearm, and it stays there on the way up. */
const racked =
  (from = -30, to = -12): Gear =>
  ({ hand, farHand, p }) => ({
    far: [kettlebell(farHand, -from - (to - from) * p)],
    front: [kettlebell(hand, from + (to - from) * p)],
  })
const oneRacked: Gear = ({ hand, p }) => ({ front: [kettlebell(hand, -30 + 18 * p)] })
/** The same from the side, where the bell sits behind the wrist. */
const sideRacked = inBothHands((hand, { p }) => kettlebell(hand, -20 + 30 * p))

/** Dips at the knees, then the legs send the weight up and the arms finish. */
export const pushPress = (gear: Gear[], arm?: SideLift['arm']) =>
  overheadPress(
    {
      stand: [0, -4],
      shin: [2, 20, 2, 2, 2],
      thigh: [-1, -22, -2, -1, -1],
    },
    gear,
    {
      tempo: { out: 1.6, back: 1.6 },
      arm: arm ?? {
        on: 'shoulder',
        hand: [
          [8, 8, 8, 8, 7, 5, 3],
          [-5, -5, -6, -10, -17, -26, -35],
        ],
        upperLength: [13, 13, 13, 16, 18.6],
      },
    },
  )

/** Which way a straight arm points: 0 is level in front, 90 hangs down. */
const armAngle = ({ shoulder, hand }: Frame) =>
  (Math.atan2(hand.y - shoulder.y, hand.x - shoulder.x) * 180) / Math.PI

/** The hips drive the weight up to shoulder height, or overhead, on straight arms. */
const swing = (arms: Track, gear: Gear[], extra: Partial<SideLift> = {}) =>
  side({
    works: ['HAMSTRINGS', 'GLUTES'],
    legs: { stand: [0, -4], shin: [12, 3, 2], thigh: [-46, -14, -2] },
    lean: [60, 22, -1],
    nod: [-14, -4, 0],
    arm: { upper: arms, fore: arms },
    tempo: { out: 1, back: 1 },
    view: { width: 210, centre: 8 },
    gear,
    ...extra,
  })

/** On the back on the floor, pressing up until the elbow is straight. */
export const floorPress = (gear: Gear[], extra: Partial<SideLift> = {}) =>
  side({
    works: ['CHEST', 'TRICEPS'],
    legs: { hip: [14, -6], ankle: [44, -4] },
    lean: -90,
    arm: {
      hand: [
        [-5, -12],
        [-20, -41.4],
      ],
      upperLength: [12, 14, 18.6],
    },
    view: { width: 150, centre: 4 },
    gear: [mat(-32, 24), ...gear],
    ...extra,
  })
const FLAT_LEGS = { hip: [14, -6], thigh: 90, shin: 91 } as const
const floorBell: Gear = ({ hand, p }) => ({ front: [kettlebell(hand, 60 - 40 * p)] })
const oneArmFloorPress = (legs: SideLift['legs'] = FLAT_LEGS, extra: Partial<SideLift> = {}) =>
  floorPress([floorBell], {
    legs,
    farArm: { upper: 96, fore: 92 },
    view: { width: 170, centre: 14 },
    ...extra,
  })

const SPLIT_SIT: Partial<WideLift> = {
  hip: [0, -7],
  leg: { knee: [22, -6], ankle: [45, -4] },
}

export const KETTLEBELLS: Record<string, Demonstration> = {
  'one-arm-kettlebell-swings': swing(
    [206, 176, 92],
    [(body) => ({ front: [kettlebell(body.hand, armAngle(body) - 90)] })],
    { farArm: { upper: [200, 184], fore: [196, 178] } },
  ),
  'vertical-swing': swing(
    [204, 176, 90, 14],
    [(body) => ({ front: [dumbbell(body.hand, armAngle(body))] })],
    { tempo: { out: 1.3, back: 1.3 }, view: { width: 230, centre: 6 } },
  ),
  'kettlebell-one-legged-deadlift': side({
    works: ['HAMSTRINGS', 'GLUTES'],
    tempo: LOWERING_FIRST,
    legs: { stand: [0, -4], shin: [2, 5], thigh: [-2, -28] },
    farLeg: { thigh: [182, 266], shin: [186, 272] },
    lean: [1, 80],
    nod: [0, -8],
    arm: { upper: [180, 184], fore: [178, 180] },
    view: { width: 210, centre: -6 },
    gear: [oneHanging],
  }),

  'two-arm-kettlebell-row': bentRow([12, 5], [hanging]),
  'one-arm-kettlebell-row': bentRow([12, 5], [oneHanging], {
    farArm: { hand: [14, -33], fold: 1 },
  }),
  'alternating-kettlebell-row': bentRow([12, 5], [hanging], {
    arm: {
      on: 'shoulder',
      hand: [
        [0.5, 0.5, -12],
        [35, 35, 16],
      ],
    },
    farArm: {
      on: 'shoulder',
      hand: [
        [-12, 0.5, 0.5],
        [16, 35, 35],
      ],
    },
    tempo: { out: 2, back: 2 },
  }),

  'front-squats-with-two-kettlebells': squat('none', {
    shin: 34,
    thigh: 100,
    over: 2,
    arm: { on: 'trunk', hand: [27, 9], fold: 1, upperLength: 14 },
    gear: [inBothHands((hand) => kettlebell(hand, -40))],
  }),
  'kettlebell-pistol-squat': squat('none', {
    shin: 36,
    thigh: 108,
    over: 4,
    farLeg: { thigh: [164, 80], shin: [170, 82] },
    arm: { on: 'trunk', hand: [23, 12], fold: 1, upperLength: 14, foreLength: 15 },
    gear: [({ hand }) => ({ front: [kettlebell(hand)] })],
  }),
  'one-arm-overhead-kettlebell-squats': squat('none', {
    shin: 36,
    thigh: 102,
    over: 4,
    arm: { upper: [2, -4], fore: [1, -2] },
    farArm: { upper: [180, 96], fore: [176, 92] },
    view: { width: 230 },
    gear: [({ hand }) => ({ front: [kettlebell(hand, 14)] })],
  }),
  // The bell goes under the front thigh to the other hand.
  'lunge-pass-through': lunge(
    'forward',
    {
      hand: [
        [-16, 0, 14],
        [-47.4, -45, -25],
      ],
      fold: 1,
    },
    [oneHanging],
    {
      works: ['HAMSTRINGS', 'GLUTES', 'QUADS'],
      lean: [3, 8, 16],
      farArm: {
        hand: [
          [-13, 3, 18],
          [-48.6, -46, -26],
        ],
        fold: 1,
      },
    },
  ),

  'alternating-kettlebell-press': frontPress({
    gear: [racked(-30, -12)],
    otherArm: { on: 'shoulder', hand: [11, -12], fold: 1, upperLength: 15 },
  }),
  'kettlebell-seesaw-press': frontPress({
    gear: [racked()],
    lean: [4, -4],
    otherArm: {
      on: 'shoulder',
      hand: [
        [5, 11],
        [-34.6, -12],
      ],
      fold: 1,
      upperLength: [18.6, 17, 15],
    },
  }),
  'two-arm-kettlebell-military-press': frontPress({ gear: [racked()] }),
  'one-arm-kettlebell-military-press-to-the-side': frontPress({
    gear: [oneRacked],
    otherArm: { upper: 168, fore: 176 },
    rests: 'arm',
  }),
  'one-arm-kettlebell-para-press': frontPress({
    gear: [oneRacked],
    otherArm: { upper: 168, fore: 176 },
    rests: 'arm',
  }),
  'kettlebell-arnold-press': overheadPress(
    STANDING,
    [({ hand, p }) => ({ front: [kettlebell(hand, -50 + 60 * p)] })],
    {
      arm: {
        on: 'shoulder',
        hand: [
          [15, 11, 3],
          [-4, -16, -35],
        ],
        upperLength: [18.6, 14, 18.6],
      },
      farArm: RESTING,
    },
  ),
  'kettlebell-seated-press': frontPress({
    ...SPLIT_SIT,
    gear: [oneRacked],
    otherArm: { upper: 130, fore: 120 },
    rests: 'arm',
    view: { width: 170 },
  }),
  'double-kettlebell-push-press': pushPress([sideRacked]),
  'one-arm-kettlebell-push-press': {
    ...pushPress([({ hand, p }) => ({ front: [kettlebell(hand, -20 + 30 * p)] })]),
  },

  'one-arm-kettlebell-floor-press': oneArmFloorPress(),
  'extended-range-one-arm-kettlebell-floor-press': oneArmFloorPress(FLAT_LEGS, {
    farLeg: { ankle: [42, -5] },
  }),
  'leg-over-floor-press': oneArmFloorPress(FLAT_LEGS, { farLeg: { ankle: [42, -5] } }),
  'alternating-floor-press': floorPress(
    [
      ({ hand, farHand, p }) => ({
        far: [kettlebell(farHand, 20 + 40 * p)],
        front: [kettlebell(hand, 60 - 40 * p)],
      }),
    ],
    {
      legs: FLAT_LEGS,
      farArm: {
        hand: [
          [-10, -3],
          [-42.6, -21.2],
        ],
        upperLength: [18.6, 14, 12],
      },
      tempo: { out: 1.4, back: 1.4 },
      view: { width: 170, centre: 14 },
    },
  ),

  'kettlebell-overhead-triceps-extension': overhead(
    STANDING,
    [({ hand }) => ({ front: [kettlebell(shift(hand, 0, 1))] })],
    { view: { width: 230 } },
  ),
  'kettlebell-sumo-high-pull': wide({
    works: ['TRAPS', 'GLUTES', 'QUADS'],
    hip: [0, [-25, -48, -50]],
    depth: [0.84, 1, 1],
    leg: {
      knee: [
        [22, 15, 14],
        [-25.6, -27, -27.4],
      ],
      ankle: [20, -4],
    },
    arm: {
      on: 'shoulder',
      elbow: [
        [-1, 1, 9.4],
        [17.6, 18, -5],
      ],
      hand: [
        [-8.8, -8.8, -6.8],
        [32, 32, -1],
      ],
    },
    order: 'legs in front',
    view: { width: 200 },
    gear: [({ hand }) => ({ front: [kettlebell(point(0, hand.y))] })],
  }),
}
