import { point } from '../body'
import type { Demonstration } from '../draw'
import { band, barbell, cable, dumbbell, frame, handle, pad, pulley, rope } from '../gear'
import { partner } from '../partner'
import { curve, side, track, wide, type SideLift } from '../pose'
import {
  CHEST_DOWN,
  CHEST_DOWN_LEAN,
  INCLINE,
  ON_INCLINE,
  STANDING,
  bar,
  chestPad,
  inBothHands,
  inclineBench,
  mat,
} from '../setups'
import { SITTING } from './presses'
import { pullUp } from './pulls'

type Extras = Partial<SideLift>
const BACK = ['BACK'] as const

/** Back and forth over a foam roller, which turns under the body and travels half as far. */
export const rollOver = (
  at: readonly [number, number],
  lift: Omit<SideLift, 'gear' | 'works'> & { works: SideLift['works'] },
  travel = 6,
) =>
  side({
    tempo: { out: 2, back: 2 },
    view: { width: 170 },
    ...lift,
    gear: [mat(-64, 64), ({ p }) => ({ back: [foam(at[0] - travel / 2 + travel * p, at[1])] })],
  })
/** The end of a foam roller lying on the floor. */
export const foam = (x: number, radius = 6) => barbell(point(x, -radius), radius)

const RINGS = -132
/** From a hang on the rings, up and over them, to straight arms. */
const muscleUp = (start: readonly [x: number, legs: number], extra: Extras = {}) =>
  side({
    works: ['BACK', 'TRICEPS'],
    legs: {
      shoulder: [
        [start[0], -6, -13, -9, 4, 2],
        [-97, -108, -125, -139, -148, -166.6],
      ],
      thigh: [start[1], 158, 140, 150, 172, 180],
      shin: [start[1] + 46, 206, 206, 214, 206, 196],
    },
    lean: [180 - start[1] * 0.98, -14, -20, 26, 20, 2],
    arm: {
      hand: [
        [0, 0, 1, 1, 0, 0],
        [RINGS, RINGS, RINGS, RINGS, RINGS, RINGS],
      ],
      upperLength: [18.6, 15, 12, 13, 16, 18.6],
      foreLength: [17, 16, 13, 13, 15, 17],
    },
    tempo: { out: 2.4, back: 2.2 },
    view: { width: 320 },
    gear: [
      ({ hand, farHand }) => ({
        back: [frame('M-60 -1V-190H60V-1')],
        far: [rope(point(3, -190), farHand)],
        mid: [rope(point(0, -190), hand)],
        front: [handle(hand)],
      }),
    ],
    ...extra,
  })

const MIXED = pullUp(13)

export const BACKS: Record<string, Demonstration> = {
  'chin-up': pullUp(10),
  'mixed-grip-chin': MIXED,
  'wide-grip-rear-pull-up': pullUp(30, { rise: 22 }),
  'band-assisted-pull-up': pullUp(16, {
    gear: [
      ({ farKnee, knee }) => ({
        front: [band(point(1, -132), point((farKnee.x + knee.x) / 2 - 3, knee.y))],
      }),
    ],
  }),
  // Up toward one hand, down, and then up toward the other.
  'side-to-side-chins': pullUp(27, {
    hip: [
      [-7, 0, 7],
      [-90, -74, -90],
    ],
    lean: [-4, 0, 4],
    leg: {
      knee: [
        [-2, 5, 12],
        [-65.4, -49.4, -65.4],
      ],
      ankle: [
        [-3, 4, 11],
        [-41, -25, -41],
      ],
    },
    otherLeg: {
      knee: [
        [12, 5, -2],
        [-65.4, -49.4, -65.4],
      ],
      ankle: [
        [11, 4, -3],
        [-41, -25, -41],
      ],
    },
    tempo: { out: 2, back: 2 },
  }),
  // The free hand holds the working wrist.
  'one-arm-chin-up': wide({
    works: ['BACK', 'BICEPS'],
    hip: [-4, [-70, -93]],
    leg: {
      knee: [1, [-45, -68]],
      ankle: [0, [-20, -43]],
    },
    otherLeg: {
      knee: [9, [-45, -68]],
      ankle: [8, [-20, -43]],
    },
    arm: { hand: [5, -132], fold: 1, upperLength: [18.6, 17, 15] },
    otherArm: { hand: [-4, -119], fold: 1, upperLength: [18.6, 16, 12], foreLength: 17 },
    rests: 'arm',
    view: { width: 236 },
    gear: [() => ({ back: [frame('M-52 -1V-132H52V-1')] })],
  }),
  'one-handed-hang': wide({
    works: BACK,
    hip: [0, [-54, -53.2]],
    lean: [3, 8],
    leg: { knee: [6.6, -28.6], ankle: [8, -4] },
    arm: { hand: [14, -114], fold: 1 },
    otherArm: { on: 'shoulder', hand: [1, 27], fold: -1, upperLength: 17, foreLength: 15 },
    rests: 'arm',
    tempo: { out: 2.4, back: 1.8 },
    view: { width: 220 },
    gear: [() => ({ back: [frame('M-52 -1V-114H52V-1')] })],
  }),
  // Leaning back so far that the chest, not the chin, meets the bar.
  'gironda-sternum-chins': side({
    works: BACK,
    legs: {
      shoulder: [
        [-2, -10, -14],
        [-97, -112, -124],
      ],
      thigh: [172, 158, 148],
      shin: [184, 178, 172],
    },
    lean: [-4, -32, -58],
    look: [0, 8, 16],
    arm: { hand: [0, -132], upperLength: [18.6, 17, 15] },
    view: { width: 240 },
    gear: [({ hand }) => ({ back: [frame('M-46 -1V-134H46V-1')], front: [handle(hand)] })],
  }),
  'muscle-up': muscleUp([-2, 178]),
  // The swing of the legs helps the body up over the rings.
  'kipping-muscle-up': muscleUp([-2, 178], {
    legs: {
      shoulder: [
        [2, -6, -13, -9, 4, 2],
        [-97, -108, -125, -139, -148, -166.6],
      ],
      thigh: [190, 156, 126, 141, 170, 180],
      shin: [230, 196, 168, 190, 206, 196],
    },
    lean: [10, -12, -26, 20, 20, 2],
    tempo: { out: 2, back: 2.2 },
  }),
  'rope-climb': side({
    works: ['BACK', 'BICEPS'],
    legs: {
      shoulder: [
        [-8, -9, -9],
        [-108, -108, -130],
      ],
      ankle: [
        [1, 2, 2],
        [-32, -62, -62],
      ],
    },
    foot: [10, -14, 6],
    lean: [-2, -8, 0],
    arm: {
      hand: [4, -141],
      upperLength: [18.6, 18.6, 16],
    },
    farArm: {
      hand: [4, -132],
      upperLength: [18.6, 18.6, 14],
    },
    tempo: { out: 1.8, back: 1.8 },
    view: { width: 270 },
    gear: [() => ({ mid: [rope(point(4, -176), point(4, -12), 2.4)] })],
  }),
  // The feet stay on the bar and the whole body goes down as one line, hand over hand.
  'london-bridges': side({
    works: BACK,
    legs: { stand: [14, -18], shin: [-4, -76], thigh: [-4, -76] },
    foot: [0, -60],
    lean: [-4, -76],
    arm: {
      on: 'shoulder',
      hand: [
        curve((p) => (10 + 10 * p) * (0.86 + 0.14 * Math.cos(4 * Math.PI * p))),
        curve((p) => (-27 + 3 * p) * (0.86 + 0.14 * Math.cos(4 * Math.PI * p))),
      ],
    },
    farArm: {
      on: 'shoulder',
      hand: [
        curve((p) => (10 + 10 * p) * (0.86 - 0.14 * Math.cos(4 * Math.PI * p))),
        curve((p) => (-27 + 3 * p) * (0.86 - 0.14 * Math.cos(4 * Math.PI * p))),
      ],
    },
    tempo: { out: 3, back: 3 },
    view: { width: 260, centre: -14 },
    gear: [
      ({ hand }) => ({
        back: [frame('M24 -1V-156H-10M12 -1H36'), barbell(point(14, -11), 3)],
        mid: [rope(point(18, -156), hand, 2.2)],
      }),
    ],
  }),

  'incline-bench-pull': side({
    works: BACK,
    legs: CHEST_DOWN,
    foot: 30,
    lean: CHEST_DOWN_LEAN,
    arm: {
      on: 'shoulder',
      hand: [
        [3, -6],
        [34.6, 17],
      ],
    },
    view: { width: 170, centre: -4 },
    gear: [chestPad(), bar(10)],
  }),
  // Straight arms; only the shoulder blades pull together.
  'middle-back-shrug': side({
    works: ['BACK', 'TRAPS'],
    legs: CHEST_DOWN,
    foot: 30,
    lean: CHEST_DOWN_LEAN,
    retract: [-2.5, 4.5],
    arm: { upper: 178, fore: 178 },
    tempo: { out: 1.4, back: 1.6 },
    view: { width: 160, centre: -4 },
    gear: [chestPad(), inBothHands((hand) => dumbbell(hand))],
  }),
  // Lying with the back to a high pulley, straight arms from overhead to the thighs.
  'cable-incline-pushdown': side({
    works: BACK,
    legs: ON_INCLINE,
    lean: INCLINE,
    arm: { upper: [-30, 10, 50, 92], fore: [-34, 6, 48, 92] },
    view: { width: 230, centre: -12 },
    gear: [
      inclineBench,
      ({ hand }) => ({
        back: [frame('M-74 -1V-118H-64M-84 -1H-62')],
        mid: [cable(point(-62, -116), hand), pulley(point(-62, -116))],
        front: [handle(hand)],
      }),
    ],
  }),

  'dynamic-back-stretch': side({
    works: BACK,
    legs: STANDING,
    lean: [4, 0],
    arm: { upper: [204, 150, 96, 42, -4], fore: [200, 148, 94, 40, -6] },
    tempo: { out: 1, back: 1 },
    view: { width: 230 },
    gear: [],
  }),
  // The fingers are joined and the upper back rounds to reach them further away.
  'upper-back-stretch': side({
    works: ['BACK', 'TRAPS'],
    legs: STANDING,
    lean: [2, -4],
    ribs: [0, 24],
    nod: [0, 14],
    retract: [0, -4],
    arm: { upper: [110, 92], fore: [84, 90] },
    tempo: { out: 2.4, back: 1.8 },
    view: { width: 200, centre: 8 },
    gear: [],
  }),
  'one-arm-against-wall': side({
    works: BACK,
    legs: { stand: [-2, -4], shin: [6, 12], thigh: [4, 2] },
    lean: [8, 26],
    nod: [0, -8],
    arm: {
      elbow: [20, -91],
      hand: [20, -108],
    },
    farArm: { upper: 182, fore: 178 },
    tempo: { out: 2.4, back: 1.8 },
    view: { width: 220 },
    gear: [() => ({ back: [frame('M24 -1V-134')] })],
  }),
  'chair-lower-back-stretch': wide({
    works: ['BACK', 'ABS'],
    ...SITTING,
    lean: [0, 32],
    arm: {
      on: 'shoulder',
      hand: [
        [9, 6],
        [26, 21],
      ],
      fold: -1,
    },
    otherArm: { upper: [20, -6], fore: [10, -24] },
    tempo: { out: 2.4, back: 1.8 },
    view: { width: 190 },
    gear: [
      () => ({
        back: [
          frame('M-14 -1V-24M14 -1V-24M-14 -28V-66H14V-28'),
          pad(point(-13, -26.4), point(13, -26.4)),
        ],
      }),
    ],
  }),
  // The top arm is bent behind the head and the helper eases the elbow back.
  'overhead-lat': side({
    works: BACK,
    legs: { hip: [0, -6.4], ankle: [44, -4] },
    lean: 1,
    arm: { upper: [26, -10], fore: [-106, -152] },
    farArm: { upper: 168, fore: 90 },
    tempo: { out: 2.4, back: 1.8 },
    view: { width: 200, centre: 2 },
    gear: [
      mat(-16, 56),
      partner({
        hip: point(-32, -46),
        lean: 16,
        legs: [
          [point(-20, -25), point(-24, -4)],
          [point(-40, -25), point(-52, -5)],
        ],
        holds: ({ elbow }) => [elbow],
      }),
    ],
  }),
  'side-lying-floor-stretch': wide({
    works: BACK,
    hip: [-2, -7],
    lean: 90,
    tilt: 90,
    leg: { knee: [-26, -5], ankle: [-51, -4] },
    otherLeg: { knee: [27, -11], ankle: [50, -8] },
    arm: {
      on: 'floor',
      hand: [[40, 57], -3.4],
      fold: 1,
      upperLength: [14, 18.6],
      foreLength: [13, 17],
    },
    otherArm: {
      on: 'shoulder',
      elbow: [
        [4, -6, -17],
        [10, -8, -4],
      ],
      hand: [
        [-6, -16, -33],
        [13, 0, 2],
      ],
    },
    tempo: { out: 2.4, back: 1.8 },
    view: { width: 180, centre: 4 },
    gear: [mat(-60, 70)],
  }),

  'rhomboids-smr': rollOver([-20, 6], {
    works: ['BACK', 'TRAPS'],
    legs: { shoulder: [[-34, -22], -20], ankle: [24, -4] },
    lean: [-98, -94],
    look: 20,
    nod: 20,
    arm: { on: 'trunk', hand: [24, 7], upperLength: 11, foreLength: 11 },
    view: { width: 160, centre: -4 },
  }),
  // Lying on one side over the roller, the lower arm stretched out.
  'latissimus-dorsi-smr': wide({
    works: BACK,
    hip: [[-14, -4], -12],
    lean: [78, 80],
    tilt: 84,
    leg: { knee: [[-38, -28], -7], ankle: [[-62, -53], -4] },
    otherLeg: { knee: [[24, 14], -26], ankle: [[30, 26], -4] },
    arm: { upper: 74, fore: 84 },
    otherArm: { on: 'shoulder', hand: [-10, 9], fold: 1, upperLength: 13, foreLength: 12 },
    tempo: { out: 2, back: 2 },
    view: { width: 190, centre: 4 },
    gear: [mat(-66, 66), ({ p }) => ({ back: [foam(track([7, 12], p), 5)] })],
  }),
}
