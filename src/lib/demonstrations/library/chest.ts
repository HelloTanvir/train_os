import { point, step } from '../body'
import { type Demonstration, LOWERING_FIRST } from '../draw'
import {
  ball,
  band,
  block,
  cable,
  dumbbell,
  frame,
  handle,
  pad,
  pulley,
  punchbag,
  rope,
} from '../gear'
import { endOn, side, track, wide, type Gear, type SideLift } from '../pose'
import { partner } from '../partner'
import {
  DECLINE,
  ON_BENCH,
  ON_DECLINE,
  STANDING,
  bar,
  declineBench,
  flatBench,
  forearmAngle,
  mat,
} from '../setups'
import { thrown } from './core'
import { FACING, pushUp, sweep } from './presses'

type Extras = Partial<SideLift>
const CHEST = ['CHEST'] as const
const THROWS = ['CHEST', 'TRICEPS', 'FRONT_DELT'] as const

/** Only the shoulders on the bench, the hips low in front of it. */
const pullover = (arm: SideLift['arm']) =>
  side({
    works: ['CHEST', 'BACK'],
    tempo: LOWERING_FIRST,
    legs: { hip: [14, -26], ankle: [43, -4] },
    lean: -102,
    nod: 6,
    arm,
    view: { width: 180, centre: 2 },
    gear: [
      () => ({
        back: [frame('M-14 -1V-20M-22 -1H-6'), pad(point(-21, -22.4), point(-7, -22.4), 5)],
      }),
      // Held by one end, so the rest of it hangs past the hands.
      (body) => ({
        front: [dumbbell(step(body.hand, forearmAngle(body), 4), forearmAngle(body) - 90)],
      }),
    ],
  })

/** From the chest to straight out, and the ball flies on. */
const PUSHED = {
  on: 'shoulder',
  elbow: [
    [-4, -4, 17, 17.4],
    [14, 14, 5, 5],
  ],
  hand: [
    [9, 9, 33.4, 34],
    [9, 9, 4, 4],
  ],
} as const
const chestPass = (extra: Extras) =>
  side({
    works: THROWS,
    legs: STANDING,
    lean: 0,
    arm: PUSHED,
    tempo: { out: 1, back: 1.6 },
    view: { width: 240, centre: 34 },
    gear: [thrown(0.68, [58, 2])],
    ...extra,
  })
/** Sitting back on the heels, then the hips drive forward. */
const kneelingPush = chestPass({
  legs: { kneel: [-4, -4], thigh: [-46, -46, 10, 16], shin: -95 },
  foot: 80,
  lean: [20, 22, 20, 30],
  gear: [mat(-34, 8), thrown(0.68, [58, 4])],
  view: { width: 220, centre: 30 },
})
/** A low start, two steps, and the ball pushed away on the second. */
const runningPush = (start: SideLift['arm'], low: boolean) =>
  chestPass({
    legs: {
      hip: [
        [-32, -22, -6, 4],
        [low ? -36 : -42, -42, -49, -51],
      ],
      ankle: [
        [-18, -18, 2, 18],
        [-4, -4, -12, -4],
      ],
    },
    farLeg: {
      ankle: [
        [-46, -22, -12, -14],
        [-7, -12, -5, -8],
      ],
      foot: [34, 30, 6, 30],
    },
    lean: [low ? 84 : 52, 44, 20, 14],
    nod: [-20, -10, 0, 0],
    arm: start,
    tempo: { out: 1.4, back: 1.8 },
    view: { width: 260, centre: 20 },
  })

/** Hands wide on the floor, from past the head. */
const widePushUp = (extra: Partial<Parameters<typeof endOn>[0]> = {}) =>
  endOn({
    works: CHEST,
    tempo: LOWERING_FIRST,
    height: [-34, -15],
    faceUp: false,
    legs: 'hidden',
    arm: { hand: [28.6, -2.8], fold: -1 },
    gear: [],
    ...extra,
  })

/** The bag hangs from a chain and swings away from the push. */
const bagTurn = (p: number) => track([0, -3, -22, -34], p)
const heavyBag: Gear = ({ p }) => ({
  back: [frame('M-20 -1V-134H52V-1')],
  mid: [punchbag(point(36, -134), bagTurn(p))],
})
const rings: Gear = ({ hand, farHand }) => ({
  back: [frame('M-14 -1V-128H66V-1')],
  far: [rope(point(hand.x + 2, -128), farHand)],
  mid: [rope(point(hand.x, -128), hand)],
  front: [handle(hand)],
})

export const CHESTS: Record<string, Demonstration> = {
  'bent-arm-dumbbell-pullover': pullover({ upper: [8, -72], fore: [-38, -122] }),
  'straight-arm-dumbbell-pullover': pullover({ upper: [6, -90], fore: [-2, -98] }),
  'wide-grip-decline-barbell-pullover': side({
    works: ['CHEST', 'BACK'],
    tempo: LOWERING_FIRST,
    legs: ON_DECLINE,
    lean: DECLINE,
    arm: { upper: [4, -104], fore: [0, -112] },
    view: { width: 210, centre: -4 },
    gear: [declineBench, bar(9)],
  }),
  // One wide arc from the thighs to behind the head.
  'front-raise-and-pullover': side({
    works: ['CHEST', 'FRONT_DELT', 'BACK'],
    legs: ON_BENCH,
    lean: -92,
    arm: { upper: [76, 34, -10, -54, -98], fore: [72, 28, -18, -62, -106] },
    tempo: { out: 2, back: 2 },
    view: { width: 200, centre: 0 },
    gear: [flatBench, bar(8)],
  }),

  'cable-iron-cross': wide({
    works: CHEST,
    ...FACING,
    arm: { upper: [84, 168], fore: [80, 176] },
    view: { width: 220 },
    gear: [
      ({ hand, farHand }) => ({
        back: [
          frame('M-74 -1V-118M74 -1V-118M-84 -1H-64M64 -1H84'),
          pulley(point(-74, -114)),
          pulley(point(74, -114)),
        ],
        front: [
          cable(point(-74, -114), farHand),
          cable(point(74, -114), hand),
          handle(farHand),
          handle(hand),
        ],
      }),
    ],
  }),
  'cross-over-with-bands': wide({
    works: CHEST,
    ...FACING,
    arm: sweep(90, 4, 0, 1),
    view: { width: 190 },
    gear: [
      ({ hand, farHand }) => ({
        back: [
          frame('M-66 -1V-100M66 -1V-100M-76 -1H-56M56 -1H76'),
          band(point(-66, -80), farHand),
          band(point(66, -80), hand),
        ],
        front: [handle(farHand), handle(hand)],
      }),
    ],
  }),
  'dynamic-chest-stretch': wide({
    works: CHEST,
    ...FACING,
    arm: sweep(4, 96, 1, 0),
    tempo: { out: 0.9, back: 0.9 },
    view: { width: 190 },
    gear: [],
  }),
  // The palms push against each other; nothing else moves.
  'isometric-chest-squeezes': wide({
    works: CHEST,
    ...FACING,
    arm: {
      on: 'shoulder',
      elbow: [
        [9, 7],
        [13.6, 12],
      ],
      hand: [[-5.6, -9.2], 11],
    },
    tempo: { out: 0.8, back: 1 },
    view: { width: 190 },
    gear: [],
  }),

  'decline-push-up': pushUp({ feet: 18, gear: [() => ({ back: [block(-60, -36, 18)] })] }),
  'push-ups-with-feet-elevated': pushUp({
    feet: 20,
    gear: [
      () => ({
        back: [frame('M-62 -1V-18M-44 -1V-18'), pad(point(-70, -19.8), point(-38, -19.8))],
      }),
    ],
  }),
  'push-ups-with-feet-on-an-exercise-ball': pushUp({
    feet: 24,
    gear: [() => ({ back: [ball(point(-44, -13.4), 12.6)] })],
  }),
  'suspended-push-up': pushUp({
    hands: 34,
    gear: [rings],
    view: { width: 220, centre: 0 },
  }),
  'single-arm-push-up': pushUp({
    farArm: { on: 'trunk', hand: [10, -7], fold: 1, upperLength: 14, foreLength: 13 },
  }),
  'push-up-wide': widePushUp(),
  // The weight goes over to one arm, which bends, while the other straightens.
  'isometric-wipers': widePushUp({
    height: [-16, -17, -16],
    across: [-11, 0, 11],
    arm: { hand: [32, -2.6], fold: -1, upperLength: 17, foreLength: 16 },
    tempo: { out: 1.8, back: 1.8 },
  }),
  'chest-stretch-on-stability-ball': endOn({
    works: CHEST,
    height: [-30, -19],
    faceUp: false,
    legs: 'hidden',
    arm: { hand: [26, -2.6], fold: -1 },
    otherArm: { hand: [38, -29], fold: -1 },
    rests: 'arm',
    tempo: { out: 2.4, back: 1.6 },
    gear: [() => ({ back: [ball(point(-43, -14), 13)] })],
  }),
  // Down, then up hard enough for the hands to leave the floor.
  'plyo-push-up': pushUp({
    legs: { stand: [-46, -7], shin: [70, 85, 70, 65], thigh: [70, 85, 70, 65] },
    lean: [70, 85, 70, 65],
    foot: [62, 77, 62, 57],
    arm: {
      hand: [
        [29, 29, 29, 27],
        [-2.5, -2.5, -2.5, -9],
      ],
      upperLength: [18.6, 16, 18.6, 18.6],
      fold: 1,
    },
    tempo: { out: 1.6, back: 1.2 },
  }),
  // From the boxes to the floor, landing with bent elbows.
  'drop-push': pushUp({
    legs: { stand: [-46, -7], shin: [57, 66, 79, 70], thigh: [57, 66, 79, 70] },
    lean: [57, 66, 79, 70],
    foot: [49, 58, 71, 62],
    arm: {
      hand: [
        [22, 27, 29, 29],
        [-16.5, -14, -2.5, -2.5],
      ],
      upperLength: [18.6, 18.6, 15, 18.6],
      fold: 1,
    },
    tempo: { out: 1.4, back: 1.8 },
    gear: [() => ({ back: [block(12, 36, 14)] })],
  }),

  'chest-push-multiple-response': kneelingPush,
  'chest-push-single-response': kneelingPush,
  'medicine-ball-chest-pass': chestPass({
    legs: { stand: [0, -4], shin: [6, 12, 4, 4], thigh: [-6, -16, 0, 0] },
    lean: [2, 4, 4, 6],
  }),
  'chest-push-with-run-release': runningPush(
    {
      on: 'shoulder',
      elbow: [
        [-1, -4, 15, 17.4],
        [17, 14, 7, 5],
      ],
      hand: [
        [6, 9, 30, 34],
        [31, 9, 5, 4],
      ],
    },
    false,
  ),
  'chest-push-from-3-point-stance': runningPush(
    {
      on: 'shoulder',
      elbow: [
        [0, -4, 15, 17.4],
        [15, 14, 7, 5],
      ],
      hand: [
        [4, 9, 30, 34],
        [28, 9, 5, 4],
      ],
    },
    true,
  ),
  'heavy-bag-thrust': side({
    works: ['CHEST', 'TRICEPS', 'FRONT_DELT'],
    legs: {
      hip: [
        [-12, -12, -4, -2],
        [-48, -47, -49, -50],
      ],
      ankle: [6, -4],
    },
    farLeg: { ankle: [-21, -6], foot: 24 },
    lean: [8, 4, 20, 22],
    arm: {
      on: 'shoulder',
      elbow: [
        [0, -6, 15, 17.6],
        [14, 12, 6, 5],
      ],
      hand: [
        [14, 10, 31, 34.4],
        [6, 6, 5, 4],
      ],
    },
    farArm: { upper: 196, fore: 110 },
    tempo: { out: 1, back: 1.6 },
    view: { width: 250, centre: 20 },
    gear: [heavyBag],
  }),

  'elbows-back': side({
    works: CHEST,
    legs: STANDING,
    lean: [1, -3],
    arm: {
      on: 'trunk',
      hand: [3, -6],
      fold: 1,
      upperLength: [13, 18.6],
      foreLength: [13, 16],
    },
    tempo: { out: 2, back: 1.6 },
    view: { width: 190 },
    gear: [],
  }),
  // A wide grip lets the stick pass over the head, which is why the arms look short here.
  'chest-and-front-of-shoulder-stretch': side({
    works: ['CHEST', 'FRONT_DELT'],
    legs: STANDING,
    lean: [0, 2],
    arm: {
      upper: [166, 120, 74, 28, -18, -52],
      fore: [166, 120, 74, 28, -18, -52],
      upperLength: [13, 15, 13],
      foreLength: [12, 14, 12],
    },
    tempo: { out: 2.6, back: 2.2 },
    view: { width: 220 },
    gear: [({ hand }) => ({ front: [handle(hand)] })],
  }),
  'behind-head-chest-stretch': side({
    works: CHEST,
    legs: { hip: [0, -6.4], ankle: [44, -4] },
    lean: [2, 4],
    arm: {
      on: 'shoulder',
      hand: [-5, -11],
      fold: 1,
      upperLength: [9, 15],
      foreLength: [11, 15],
    },
    tempo: { out: 2.4, back: 1.8 },
    view: { width: 190, centre: 2 },
    gear: [
      mat(-16, 56),
      partner({
        hip: point(-32, -52),
        lean: 10,
        legs: [
          [point(-22, -28), point(-20, -4)],
          [point(-40, -28), point(-52, -5)],
        ],
        holds: ({ elbow }) => [elbow],
      }),
    ],
  }),
}
