import type { Muscle } from '@/lib/validation/domain'
import { point, shift, step } from '../body'
import type { Demonstration } from '../draw'
import {
  ball,
  band,
  block,
  cable,
  chain,
  frame,
  grip,
  longBar,
  pad,
  plate,
  plateEdge,
  pulley,
  rope,
} from '../gear'
import { swings } from '../gait'
import { partner } from '../partner'
import {
  curve,
  side,
  track,
  wide,
  type Gear,
  type SideLift,
  type Track,
  type WideLift,
} from '../pose'
import { chair, flatBench, mat } from '../setups'
import { HANDS_AT_HEAD } from './abs'
import { foam, rollOver } from './back'
import { bridge } from './legs'
import { FACING } from './presses'
import { ACROSS_THE_CHEST, REACHING_UP } from './shoulders'

type Extras = Partial<SideLift>
const HIPS = ['GLUTES', 'HAMSTRINGS'] as const
const QUADS = ['QUADS'] as const
const HAMSTRINGS = ['HAMSTRINGS'] as const
const CALVES = ['CALVES'] as const
const LOWER_BACK = ['LOWER_BACK'] as const
const NECK = ['NECK'] as const

/** Eased into, rather than lifted. */
const EASED = { out: 2.4, back: 1.8 } as const
const HANDS_ON_HIPS = { on: 'trunk', hand: [3, 3], upperLength: 16, foreLength: 13 } as const

const ALL_FOURS = {
  legs: { hip: [-14, -29], thigh: 180, shin: 266 },
  lean: 72,
  nod: -8,
  arm: { hand: [14, -2.6] },
  view: { width: 180 },
  gear: [mat(-48, 30)],
} as const
/** On hands and knees, with the near leg doing something. */
const onAllFours = (thigh: Track, shin: Track, extra: Extras = {}) =>
  side({
    works: HIPS,
    ...ALL_FOURS,
    legs: { ...ALL_FOURS.legs, thigh, shin },
    farLeg: { thigh: 180, shin: 266 },
    ...extra,
  })

/** Standing on the far leg, holding on in front, with the near leg moving. */
const standingLeg = (thigh: Track, shin: Track, gear: Gear[], extra: Extras = {}) =>
  side({
    works: HIPS,
    legs: { hip: [0, -52.6], thigh, shin },
    farLeg: { ankle: [2, -4] },
    lean: [4, 12],
    arm: { hand: [28, -60], fold: 1 },
    view: { width: 190, centre: 2 },
    gear,
    ...extra,
  })
const upright =
  (x: number): Gear =>
  () => ({ back: [frame(`M${x - 9} -1H${x + 9}M${x} -1V-100`)] })

/** On the back with the head to the left, one leg flat and the near one raised. */
const onBack = (thigh: Track, shin: Track, arm: SideLift['arm'], extra: Extras = {}) =>
  side({
    works: HAMSTRINGS,
    legs: { hip: [8, -6.4], thigh, shin },
    farLeg: { thigh: 91, shin: 90 },
    lean: -90,
    arm,
    tempo: EASED,
    view: { width: 180, centre: 8 },
    gear: [mat(-42, 62)],
    ...extra,
  })
const BEHIND_THIGH = { hand: [6, -25], fold: -1 } as const
/** Face down, the head to the right on the hands. */
const prone = (thigh: Track, shin: Track, extra: Extras = {}) =>
  side({
    works: HAMSTRINGS,
    legs: { hip: [6, -6.4], thigh, shin },
    farLeg: { thigh: 270, shin: 270 },
    lean: 90,
    nod: -8,
    arm: { hand: [50, -3], upperLength: 12, foreLength: 12 },
    view: { width: 200, centre: -4 },
    gear: [mat(-52, 56)],
    ...extra,
  })

const FLOOR_SEAT = { hip: [-14, -6.4], thigh: 90, shin: 91 } as const
/** Sitting on the floor with the legs out straight, folding forward. */
const longSit = (works: readonly Muscle[], extra: Extras) =>
  side({
    works,
    legs: FLOOR_SEAT,
    lean: [4, 50],
    arm: { upper: 120, fore: 100 },
    tempo: EASED,
    view: { width: 180, centre: 6 },
    gear: [mat(-28, 48)],
    ...extra,
  })

/** One foot in front of the other. The near leg goes to `near`, the far one to `far`. */
const split = (
  works: readonly Muscle[],
  hip: readonly [Track, Track],
  near: readonly [Track, Track],
  far: readonly [Track, Track],
  extra: Extras,
) =>
  side({
    works,
    legs: { hip, ankle: near },
    foot: 0,
    farLeg: { ankle: far, foot: 0 },
    lean: 2,
    arm: HANDS_ON_HIPS,
    tempo: EASED,
    view: { width: 200 },
    gear: [],
    ...extra,
  })

/** A straight leg seen from the front, swinging from one angle out to the side to another. */
const swung = (from: number, to: number) => {
  const at = (p: number, length: number) =>
    step(point(4.6, -54), 180 - (from + (to - from) * p), length)
  return {
    knee: [curve((p) => at(p, 24.8).x), curve((p) => at(p, 24.8).y)],
    ankle: [curve((p) => at(p, 49.6).x), curve((p) => at(p, 49.6).y)],
  } as const
}
const ON_HIP = { on: 'shoulder', hand: [1, 27], fold: -1, upperLength: 17, foreLength: 15 } as const
const sideways = (from: number, to: number, gear: Gear[], extra: Partial<WideLift> = {}) =>
  wide({
    works: ['ADDUCTORS', 'QUADS'],
    ...FACING,
    leg: swung(from, to),
    otherLeg: { knee: [4, -29], ankle: [3, -4] },
    rests: 'leg',
    arm: ON_HIP,
    view: { width: 200, centre: 10 },
    gear,
    ...extra,
  })

/** The left arm bent behind the head while the trunk leans over to the right. */
const sideStretch = (lean: number, extra: Partial<WideLift>) =>
  wide({
    works: ['ABS'],
    ...FACING,
    lean: [0, lean],
    arm: { hand: [11, -56], fold: -1 },
    otherArm: { upper: [34, 34 - lean], fore: [-112, -112 - lean], foreLength: 14 },
    order: 'arms behind',
    tempo: EASED,
    view: { width: 200 },
    gear: [],
    ...extra,
  })

/** Lying on a bench with the head past its end, moving only the neck, a plate held on the head. */
const neckOnBench = (face: 'up' | 'down') => {
  const up = face === 'up'
  const nod = (p: number) => (up ? -36 + 62 * p : 34 - 62 * p)
  const out = (up ? 1 : -1) * 8.4
  const turn = (p: number) => (nod(p) * Math.PI) / 180
  return side({
    works: NECK,
    legs: up
      ? { hip: [20, -31.5], thigh: 84, shin: 184 }
      : { hip: [-20, -31.5], thigh: 270, shin: 270 },
    lean: up ? -90 : 90,
    nod: curve(nod),
    arm: {
      on: 'head',
      hand: [curve((p) => -out * Math.sin(turn(p))), curve((p) => out * Math.cos(turn(p)))],
      fold: up ? -1 : 1,
      upperLength: 14,
      foreLength: 14,
    },
    view: { width: 190, centre: up ? 8 : -14 },
    gear: [
      () =>
        up
          ? { back: [frame('M0 -1V-22M34 -1V-22'), pad(point(-7, -24.2), point(38, -24.2))] }
          : { back: [frame('M0 -1V-22M-56 -1V-22'), pad(point(-66, -24.2), point(7, -24.2))] },
      ({ hand, p }) => ({ front: [plateEdge(hand, nod(p), 8)] }),
    ],
  })
}

const KNEELING_LEFT = [
  [point(-46, -4), point(-68, -4)],
  [point(-34, -26), point(-34, -4)],
] as const

/** The knee seen from the hip as it is pulled in, for the hands that hold it. */
const pulledIn = { thigh: [44, -6, -38], shin: [138, 128, 112] } as const
const onKnee = {
  hand: [
    curve((p) => step(point(8, -6.4), track(pulledIn.thigh, p), track([4, 18, 23], p)).x),
    curve((p) => step(point(8, -6.4), track(pulledIn.thigh, p), track([4, 18, 23], p)).y - 3),
  ],
  fold: -1,
} as const

/** Sitting up on a roller, held up on the hands behind, rolling the legs over it. */
const handsBehind = (from: number, to: number, y: number) =>
  ({
    lean: -35,
    nod: 16,
    arm: { hand: [(from + to) / 2 - 20, -2.8], fold: -1 },
    legs: { hip: [[from, to], y] },
  }) as const

export const STRETCHES: Record<string, Demonstration> = {
  'glute-kickback': onAllFours([180, 276], [266, 360]),
  'rear-leg-raises': onAllFours([180, 284], [266, 286], { works: ['QUADS', 'GLUTES'] }),
  'all-fours-quad-stretch': onAllFours([180, 216, 250], [266, 340, 400], {
    works: QUADS,
    arm: {
      hand: [
        [14, 2, -21],
        [-2.6, -12, -39],
      ],
    },
    farArm: { hand: [17, -3.8] },
    tempo: EASED,
  }),
  'hip-extension-with-bands': standingLeg(
    [180, 216],
    [180, 216],
    [upright(28), ({ ankle }) => ({ mid: [band(point(28, -12), ankle)] })],
  ),
  'one-legged-cable-kickback': standingLeg(
    [172, 222],
    [184, 232],
    [upright(34), ({ ankle }) => ({ mid: [cable(point(34, -10), ankle), pulley(point(34, -10))] })],
    { lean: [12, 20], arm: { hand: [34, -62], fold: 1 } },
  ),
  'leg-lift': standingLeg(
    [180, 212],
    [180, 212],
    [() => ({ back: [frame('M28 -1V-50M18 -1H40'), pad(point(22, -52), point(34, -52))] })],
    { lean: [6, 12], arm: { hand: [26, -55], fold: 1 } },
  ),
  'hip-flexion-with-band': standingLeg(
    [180, 90],
    [180, 184],
    [upright(-34), ({ ankle }) => ({ mid: [band(point(-34, -12), ankle)] })],
    { works: ['QUADS'], lean: 0, arm: HANDS_ON_HIPS, view: { width: 190, centre: -6 } },
  ),
  // A straight leg swings like a pendulum, as far as it goes each way.
  'front-leg-raises': standingLeg(
    swings(98, 214),
    swings(98, 214),
    [() => ({ back: [frame('M6 -1V-24H26V-1M6 -24V-50')] })],
    {
      works: ['HAMSTRINGS', 'GLUTES'],
      cycle: 2.2,
      steps: 24,
      lean: swings(-5, 10),
      arm: HANDS_ON_HIPS,
      farArm: { hand: [7, -51], fold: 1 },
      view: { width: 210 },
    },
  ),
  'side-leg-raises': sideways(
    -12,
    52,
    [() => ({ back: [frame('M-42 -1V-24H-24V-1M-24 -24V-50')] })],
    {
      works: ['ADDUCTORS'],
      lean: [0, -6],
      otherArm: { hand: [25, -51], fold: -1 },
      tempo: { out: 1, back: 1 },
    },
  ),
  'cable-hip-adduction': sideways(
    30,
    -12,
    [
      upright(66),
      ({ ankle }) => ({ front: [cable(point(66, -10), ankle), pulley(point(66, -10))] }),
    ],
    { view: { width: 200, centre: 24 } },
  ),
  'band-hip-adductions': sideways(
    26,
    -12,
    [upright(66), ({ ankle }) => ({ front: [band(point(66, -8), ankle)] })],
    { works: ['ADDUCTORS'], view: { width: 200, centre: 24 } },
  ),
  'flutter-kicks': side({
    works: HIPS,
    cycle: 1,
    legs: { hip: [-12, -31], thigh: swings(262, 282), shin: swings(262, 282) },
    farLeg: { thigh: swings(262, 282, 0.5), shin: swings(262, 282, 0.5) },
    lean: 90,
    nod: -12,
    arm: { hand: [38, -25], upperLength: 15, foreLength: 14 },
    view: { width: 180, centre: -6 },
    gear: [
      () => ({
        back: [frame('M-4 -1V-22M34 -1V-22'), pad(point(-10, -23.6), point(38, -23.6))],
      }),
    ],
  }),

  'butt-lift-bridge': bridge(),
  'hip-lift-with-band': bridge([
    ({ hip }) => ({ front: [band(shift(hip, 1, -6), point(4, -2))], back: [block(-2, 10, 3)] }),
  ]),
  'physioball-hip-bridge': side({
    works: HIPS,
    legs: { shoulder: [-22, -33], ankle: [30, -4] },
    lean: [-58, -92],
    nod: [20, 6],
    arm: { on: 'trunk', hand: [12, 8], upperLength: 15, foreLength: 14 },
    view: { width: 160 },
    gear: [() => ({ back: [ball(point(-27, -13.6), 13)] })],
  }),
  // One heel slides in on a towel while the other leg stays flat.
  'platform-hamstring-slides': side({
    works: HAMSTRINGS,
    legs: { hip: [8, -6.4], ankle: [[57, 27], -4.6] },
    foot: [-80, -12],
    farLeg: { thigh: 91, shin: 90 },
    lean: -90,
    arm: { hand: [6, -3], fold: -1 },
    view: { width: 180, centre: 8 },
    gear: [({ ankle }) => ({ front: [pad(point(-6, 3.4), point(6, 3.4), 1.6, ankle)] })],
  }),
  'floor-glute-ham-raise': side({
    works: HAMSTRINGS,
    legs: { kneel: [0, -4], thigh: [2, 76], shin: -92 },
    lean: [2, 78],
    nod: [0, -14],
    arm: {
      hand: [
        [14, 44, 57],
        [-46, -36, -2.6],
      ],
    },
    tempo: { out: 2.4, back: 1.4 },
    view: { width: 220, centre: -2 },
    gear: [
      mat(-80, 70),
      partner({
        hip: point(-54, -28),
        lean: 30,
        legs: [[point(-44, -4), point(-68, -4)]],
        holds: ({ ankle }) => [ankle],
      }),
    ],
  }),
  'prone-manual-hamstring': prone(270, [272, 352], {
    gear: [
      mat(-52, 56),
      partner({
        hip: point(-60, -29),
        lean: 24,
        legs: KNEELING_LEFT,
        holds: ({ ankle }) => [ankle],
      }),
    ],
    view: { width: 220, centre: -10 },
  }),
  'lying-prone-quadriceps': prone([270, 276], [330, 384], {
    works: QUADS,
    tempo: EASED,
    gear: [
      mat(-52, 56),
      partner({
        hip: point(-56, -29),
        lean: 28,
        legs: KNEELING_LEFT,
        holds: ({ ankle }) => [ankle],
      }),
    ],
    view: { width: 220, centre: -10 },
  }),
  'lying-hamstring': onBack(
    [42, 10],
    [43, 11],
    { hand: [4, -3], fold: -1 },
    {
      gear: [
        mat(-42, 62),
        partner({
          hip: point(58, -28),
          lean: -18,
          legs: [
            [point(46, -4), point(70, -4)],
            [point(40, -26), point(40, -4)],
          ],
          holds: ({ ankle }) => [ankle],
        }),
      ],
      view: { width: 200, centre: 14 },
    },
  ),
  '90-90-hamstring': onBack([2, 0], [90, 3], BEHIND_THIGH, { tempo: undefined }),
  'leg-up-hamstring-stretch': onBack([14, -10], [96, -4], {
    hand: [[9, 0], -25],
    fold: -1,
  }),
  'hamstring-stretch': onBack(
    [34, 2],
    [34, 2],
    {
      hand: [
        [6, -4],
        [-28, -32],
      ],
      fold: -1,
    },
    {
      foot: [-150, -190],
      gear: [mat(-42, 62), ({ ankle, hand }) => ({ mid: [rope(step(ankle, 0, 4), hand)] })],
    },
  ),
  'one-knee-to-chest': onBack(pulledIn.thigh, pulledIn.shin, onKnee, {
    works: ['GLUTES', 'LOWER_BACK'],
  }),
  'hug-knees-to-chest': onBack(pulledIn.thigh, pulledIn.shin, onKnee, {
    works: LOWER_BACK,
    farLeg: undefined,
  }),

  'cat-stretch': side({
    works: LOWER_BACK,
    ...ALL_FOURS,
    lean: [80, 40],
    ribs: [64, 104],
    nod: [-10, 34],
    tempo: EASED,
  }),
  'child-s-pose': side({
    works: LOWER_BACK,
    legs: { kneel: [0, -4], thigh: [0, -72], shin: -92 },
    lean: [72, 76],
    ribs: [72, 108],
    nod: [-8, 6],
    arm: { hand: [32, -2.6] },
    tempo: EASED,
    view: { width: 170, centre: 2 },
    gear: [mat(-34, 46)],
  }),
  'looking-at-ceiling': side({
    works: QUADS,
    legs: { kneel: [8, -4], thigh: [-68, -36, -8], shin: -92 },
    lean: [-10, -56, -60],
    nod: [0, -20, -34],
    arm: { hand: [-18, -11], fold: -1 },
    tempo: EASED,
    view: { width: 170, centre: -4 },
    gear: [mat(-34, 24)],
  }),
  'kneeling-forearm-stretch': side({
    works: ['FOREARMS'],
    ...ALL_FOURS,
    legs: { kneel: [-14, -4], thigh: [2, -22], shin: -94 },
    tempo: EASED,
  }),
  'downward-facing-balance': side({
    works: ['GLUTES', 'LOWER_BACK'],
    legs: {
      hip: [-2, -30],
      ankle: [
        [-46, -51],
        [-8, -40],
      ],
    },
    foot: [50, 100],
    lean: [116, 92],
    nod: [0, -12],
    arm: {
      hand: [
        [36, 46],
        [-2.6, -2.6],
      ],
    },
    view: { width: 180 },
    gear: [mat(-58, 58), () => ({ back: [ball(point(0, -12.4), 11.6)] })],
  }),
  pyramid: side({
    works: LOWER_BACK,
    legs: {
      hip: [
        [-16, -2],
        [-27, -31],
      ],
      ankle: [-44, -8],
    },
    foot: [34, 50],
    lean: [92, 122],
    nod: [-10, 6],
    arm: { hand: [[30, 34], -2.6] },
    tempo: EASED,
    view: { width: 170, centre: -2 },
    gear: [mat(-56, 50), ({ hip }) => ({ back: [ball(point(4 + hip.x / 3, -12.4), 11.6)] })],
  }),
  'hug-a-ball': side({
    works: LOWER_BACK,
    legs: { hip: [-16, -7], ankle: [18, -4] },
    lean: [10, 26],
    ribs: [14, 48],
    nod: [0, 14],
    arm: { hand: [[20, 25], -20] },
    tempo: EASED,
    view: { width: 150, centre: 2 },
    gear: [mat(-30, 40), () => ({ far: [ball(point(10, -14.4), 13.6)] })],
  }),
  'groin-and-back-stretch': side({
    works: ['ADDUCTORS', 'LOWER_BACK'],
    // The knees fall out to the sides, so the thighs point partly at the viewer.
    legs: { hip: [-12, -6.4], thigh: 62, shin: 116, thighLength: 17, shinLength: 15 },
    foot: 0,
    lean: [2, 44],
    ribs: [2, 88],
    arm: HANDS_AT_HEAD,
    tempo: EASED,
    view: { width: 150, centre: 2 },
    gear: [mat(-30, 40)],
  }),

  // The heels stay down and the body stays straight.
  'calf-stretch-elbows-against-wall': side({
    works: CALVES,
    legs: { stand: [-12, -4], shin: [22, 27], thigh: [22, 27] },
    foot: 0,
    lean: [22, 27],
    arm: {
      elbow: [33, -70],
      hand: [34, -87],
    },
    tempo: EASED,
    view: { width: 200, centre: 6 },
    gear: [() => ({ back: [frame('M38 -1V-116')] })],
  }),
  'calf-stretch-hands-against-wall': split(
    CALVES,
    [
      [-5, 2],
      [-48, -46.4],
    ],
    [-22, -4],
    [16, -4],
    {
      lean: [12, 20],
      arm: { hand: [36, -78], fold: 1 },
      gear: [() => ({ back: [frame('M39 -1V-116')] })],
    },
  ),
  'standing-soleus-and-achilles-stretch': split(
    CALVES,
    [
      [-4, -3],
      [-50, -43],
    ],
    [-15, -4],
    [12, -4],
    {},
  ),
  'standing-gastrocnemius-calf-stretch': split(
    CALVES,
    [
      [-9, -11],
      [-48.4, -46],
    ],
    [31, -19],
    [2, -4],
    {
      foot: [-8, -42],
      lean: [34, 72],
      nod: [0, -16],
      arm: {
        hand: [
          [17, 33],
          [-41, -30],
        ],
      },
      farArm: { hand: [9, -39] },
      gear: [() => ({ back: [block(22, 50, 15)] })],
    },
  ),
  'seated-calf-stretch': longSit(CALVES, {
    foot: [-80, -108],
    farLeg: { thigh: 42, shin: 138, foot: 0 },
    arm: {
      hand: [
        [8, 32],
        [-14, -14],
      ],
    },
  }),
  'seated-hamstring-and-calf-stretch': longSit(HAMSTRINGS, {
    lean: [6, 18],
    foot: [-76, -106],
    arm: {
      hand: [
        [16, 10],
        [-18, -24],
      ],
      fold: 1,
    },
    gear: [
      mat(-28, 48),
      ({ hand, ankle, p }) => ({ mid: [rope(hand, step(ankle, 14 - 30 * p, 10))] }),
    ],
  }),
  'standing-hamstring-and-calf-stretch': split(
    HAMSTRINGS,
    [
      [-8, -10],
      [-49, -47],
    ],
    [19, -7],
    [-4, -4],
    {
      foot: [0, -28],
      lean: [34, 62],
      arm: {
        hand: [
          [16, 20],
          [-41, -30],
        ],
      },
      gear: [({ hand, ankle, p }) => ({ mid: [rope(hand, step(ankle, 112 - 30 * p, 10))] })],
    },
  ),

  // From a low lunge the hips go up and back until the front leg is straight.
  'runner-s-stretch': split(
    HAMSTRINGS,
    [
      [2, -7],
      [-26, -44],
    ],
    [22, -4],
    [-36, -8],
    {
      farLeg: { ankle: [-36, -8], foot: [44, 34] },
      lean: [72, 122],
      arm: { hand: [26, -2.6] },
    },
  ),
  'world-s-greatest-stretch': split(
    HAMSTRINGS,
    [
      [0, 0, 1, -7],
      [-27, -25, -26, -44],
    ],
    [22, -4],
    [-34, -8],
    {
      foot: [0, 0, 0, -26],
      farLeg: { ankle: [-34, -8], foot: [48, 50, 48, 36] },
      lean: [2, 6, 70, 116],
      arm: {
        hand: [
          [18, 20, 28, 26],
          [-30, -28, -2.6, -2.6],
        ],
      },
      steps: 15,
      tempo: { out: 3.6, back: 2 },
    },
  ),
  'standing-toe-touches': side({
    works: HAMSTRINGS,
    legs: { stand: [0, -4], shin: [2, -3], thigh: [-1, -10] },
    lean: [2, 66, 128],
    ribs: [2, 74, 152],
    nod: [0, 0, 8],
    arm: {
      hand: [
        [2, 22, 14],
        [-47.5, -41, -6],
      ],
    },
    tempo: EASED,
    view: { width: 200 },
    gear: [],
  }),
  'upper-back-leg-grab': longSit(HAMSTRINGS, {
    lean: [6, 56],
    ribs: [8, 84],
    nod: [0, 6],
    arm: {
      hand: [
        [14, 18],
        [-10, -3],
      ],
    },
  }),
  'the-straddle': longSit(['HAMSTRINGS', 'ADDUCTORS'], {
    // The legs are out in a V, so they look shorter from here.
    legs: { ...FLOOR_SEAT, thighLength: 20, shinLength: 20 },
    farLeg: { thigh: 88, shin: 89, thighLength: 20, shinLength: 20 },
    lean: [4, 64],
    nod: [0, -10],
    arm: {
      hand: [
        [4, 42],
        [-5, -3],
      ],
    },
  }),
  'seated-floor-hamstring-stretch': longSit(HAMSTRINGS, {
    farLeg: { thigh: 74, shin: 246, thighLength: 17, shinLength: 8, foot: -60 },
    lean: [8, 52],
    arm: {
      hand: [
        [12, 33],
        [-14, -13],
      ],
    },
  }),
  'seated-hamstring': longSit(['HAMSTRINGS', 'LOWER_BACK'], {
    lean: [30, 60],
    arm: {
      hand: [
        [22, 34],
        [-12, -12],
      ],
    },
    gear: [
      mat(-28, 48),
      partner({
        hip: point(-54, -32),
        lean: 44,
        legs: [
          [point(-42, -8), point(-62, -4)],
          [point(-34, -24), point(-34, -4)],
        ],
        holds: ({ shoulder }) => [shift(shoulder, -5, -2)],
      }),
    ],
    view: { width: 200, centre: -6 },
  }),

  'kneeling-hip-flexor': split(
    QUADS,
    [
      [-3, 7],
      [-29, -25],
    ],
    [23, -4],
    [-34, -5],
    {
      farLeg: { ankle: [-34, -5], foot: 84 },
      lean: [0, -4],
      gear: [mat(-46, 38)],
    },
  ),
  'standing-hip-flexors': split(
    QUADS,
    [
      [-3, 1],
      [-49, -38],
    ],
    [15, -4],
    [-20, -7],
    {
      farLeg: { ankle: [-20, -7], foot: [18, 40] },
      lean: [1, -3],
    },
  ),
  'standing-elevated-quad-stretch': split(
    QUADS,
    [
      [0, 2],
      [-50, -41],
    ],
    [10, -4],
    [-34, -20],
    {
      farLeg: { ankle: [-34, -20], foot: 84 },
      lean: [2, -2],
      gear: [() => ({ back: [block(-58, -26, 15)] })],
    },
  ),
  'on-your-back-quad-stretch': side({
    works: QUADS,
    legs: { hip: [28, -31.5], thigh: [120, 165, 200], shin: [262, 282, 298] },
    farLeg: { thigh: 82, shin: 194 },
    lean: -90,
    arm: {
      hand: [
        [6, -1],
        [-6, -19],
      ],
      upperLength: [18.6, 12],
      foreLength: [17, 12],
    },
    farArm: { hand: [20, -38], upperLength: 15, foreLength: 14, fold: -1 },
    tempo: EASED,
    view: { width: 170, centre: 14 },
    gear: [flatBench],
  }),
  'intermediate-hip-flexor-and-quad-stretch': prone([270, 290], [310, 368], {
    works: QUADS,
    lean: [90, 80],
    arm: {
      hand: [
        [44, 32],
        [-30, -40],
      ],
      fold: 1,
    },
    tempo: EASED,
    gear: [mat(-52, 56), ({ hand, ankle }) => ({ mid: [rope(hand, step(ankle, 0, 5))] })],
  }),
  'one-half-locust': prone([270, 290], [300, 400], {
    works: QUADS,
    lean: [90, 62],
    nod: [-4, -18],
    arm: {
      hand: [
        [4, 2, -1],
        [-8, -22, -34],
      ],
    },
    farArm: { hand: [12, -3.4], upperLength: 16, foreLength: 15 },
    tempo: EASED,
  }),

  'calves-smr': rollOver(
    [26, 6],
    {
      works: CALVES,
      ...handsBehind(-16, -10, -13),
      legs: { hip: [[-16, -10], -13], thigh: 92, shin: 92 },
    },
    2,
  ),
  'hamstring-smr': rollOver(
    [2, 6],
    {
      works: HAMSTRINGS,
      ...handsBehind(-20, -10, -14),
      legs: { hip: [[-20, -10], -14], ankle: [[24, 32], -4] },
      foot: 0,
    },
    4,
  ),
  'quadriceps-smr': rollOver(
    [-16, 6],
    {
      works: QUADS,
      legs: { hip: [[-10, -2], -17], thigh: 266, shin: 274 },
      lean: 52,
      nod: -10,
      arm: { hand: [18, -2.6] },
      view: { width: 180, centre: -10 },
    },
    4,
  ),
  'lower-back-smr': rollOver(
    [-10, 6],
    {
      works: LOWER_BACK,
      legs: { hip: [[0, 6], -12], ankle: [32, -4] },
      lean: [-58, -62],
      nod: 24,
      arm: { on: 'trunk', hand: [24, 7], upperLength: 11, foreLength: 11 },
      view: { width: 160, centre: 0 },
    },
    3,
  ),
  // The stick goes up and down the front of the shins.
  'anterior-tibialis-smr': side({
    works: CALVES,
    legs: { hip: [-16, -7], ankle: [26, -4] },
    lean: [38, 24],
    arm: {
      hand: [
        [24, 13],
        [-14, -26],
      ],
    },
    tempo: { out: 1.6, back: 1.6 },
    view: { width: 150, centre: 2 },
    gear: [mat(-32, 42), ({ hand }) => ({ front: [grip(hand, 5, 48)] })],
  }),
  'foot-smr': side({
    works: CALVES,
    legs: {
      hip: [-8, -29],
      ankle: [
        [12, 22],
        [-9, -9],
      ],
    },
    foot: [6, -4],
    farLeg: { thigh: 90, shin: 181 },
    lean: 22,
    nod: 12,
    arm: { hand: [14, -36], fold: 1 },
    tempo: { out: 1.6, back: 1.6 },
    view: { width: 180 },
    gear: [chair(-3), () => ({ back: [foam(20, 2.6)] })],
  }),
  // On one side, the top foot planted in front, rolling the outside of the lower thigh.
  'iliotibial-tract-smr': wide({
    works: ['ABDUCTORS'],
    hip: [[-8, 2], -17],
    lean: 52,
    tilt: 80,
    leg: { knee: [[-32, -22], -13], ankle: [[-57, -47], -8] },
    otherLeg: { knee: [[24, 14], -29], ankle: [20, -5] },
    arm: { hand: [[24, 32], -2.6], fold: -1 },
    otherArm: ON_HIP,
    tempo: { out: 2, back: 2 },
    view: { width: 190, centre: -4 },
    gear: [mat(-66, 56), ({ p }) => ({ back: [foam(track([-18, -13], p), 5)] })],
  }),
  'peroneals-smr': wide({
    works: CALVES,
    hip: [[-8, 0], -15],
    lean: 70,
    tilt: 84,
    leg: { knee: [[-32, -24], -15], ankle: [[-57, -49], -14] },
    otherLeg: { knee: [[33, 25], -21], ankle: [[57, 49], -20] },
    arm: { hand: [[30, 36], -2.6], fold: -1, upperLength: 15, foreLength: 14 },
    otherArm: ON_HIP,
    tempo: { out: 2, back: 2 },
    view: { width: 190, centre: -10 },
    gear: [mat(-70, 50), ({ p }) => ({ back: [foam(track([-46, -42], p), 5)] })],
  }),

  'chin-to-chest-stretch': longSit(NECK, {
    lean: 2,
    ribs: [2, 12],
    nod: [0, 42],
    arm: HANDS_AT_HEAD,
  }),
  'lying-face-up-plate-neck-resistance': neckOnBench('up'),
  'lying-face-down-plate-neck-resistance': neckOnBench('down'),
  'seated-head-harness-neck-resistance': side({
    works: NECK,
    legs: { hip: [-8, -29], ankle: [17, -4] },
    lean: 44,
    nod: [34, -24],
    arm: { hand: [13, -34], fold: 1 },
    view: { width: 180, centre: 4 },
    gear: [
      () => ({ back: [frame('M-22 -1V-22M4 -1V-22'), pad(point(-28, -24), point(8, -24))] }),
      ({ head }) => ({
        front: [chain(shift(head, 3, 4), shift(head, 4, 26)), plate(shift(head, 4, 32), 7)],
      }),
    ],
  }),
  'side-neck-stretch': wide({
    works: NECK,
    ...FACING,
    head: [
      [0, 0, 5.6],
      [-10.5, -10.5, -8.6],
    ],
    arm: {
      on: 'shoulder',
      elbow: [
        [9, 18, 8],
        [15, 0, -17],
      ],
      hand: [
        [1, 15, -7],
        [27, -16, -14],
      ],
    },
    otherArm: ON_HIP,
    steps: 16,
    tempo: EASED,
    view: { width: 190 },
    gear: [],
  }),

  'triceps-stretch': wide({
    works: ['TRICEPS'],
    ...FACING,
    lean: [0, -5],
    arm: {
      on: 'shoulder',
      elbow: [
        [6, -3],
        [-17, -18],
      ],
      hand: [
        [-3, -11],
        [-5, -5],
      ],
    },
    otherArm: {
      on: 'shoulder',
      elbow: [
        [8, 3],
        [-15, -18],
      ],
      hand: [
        [-8, -12],
        [-19, -23],
      ],
    },
    order: 'arms behind',
    tempo: EASED,
    view: { width: 220 },
    gear: [],
  }),
  'tricep-side-stretch': { ...ACROSS_THE_CHEST, works: ['TRICEPS', 'REAR_DELT'] },
  'overhead-stretch': { ...REACHING_UP, works: ['ABS', 'BACK'] },
  'overhead-triceps': side({
    works: ['TRICEPS'],
    legs: { hip: [0, -6.4], ankle: [44, -4] },
    lean: 1,
    arm: { upper: [18, -8], fore: [-132, -166] },
    farArm: { upper: 168, fore: 90 },
    tempo: EASED,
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
        holds: ({ elbow, hand }) => [elbow, hand],
      }),
    ],
  }),
  // A helper behind holds the other end of the towel and pulls against it.
  'standing-towel-triceps-extension': side({
    works: ['TRICEPS'],
    legs: { stand: [0, -4], shin: 2, thigh: -1 },
    lean: 2,
    arm: { upper: [0, -10], fore: [-2, -128] },
    tempo: { out: 2, back: 1.4 },
    view: { width: 240, centre: -14 },
    gear: [
      partner({
        hip: point(-52, -52),
        lean: 2,
        legs: [
          [point(-48, -28), point(-50, -4)],
          [point(-56, -28), point(-60, -4)],
        ],
        holds: ({ hand }) => [shift(hand, -18, 14)],
      }),
      ({ hand }) => ({ front: [rope(hand, shift(hand, -18, 14), 2.4)] }),
    ],
  }),
  'standing-biceps-stretch': side({
    works: ['BICEPS', 'FRONT_DELT'],
    legs: { stand: [0, -4], shin: 2, thigh: -1 },
    lean: [0, 8],
    arm: { upper: [188, 226], fore: [190, 226] },
    tempo: EASED,
    view: { width: 200, centre: -4 },
    gear: [],
  }),
  'seated-biceps': side({
    works: ['BICEPS', 'FRONT_DELT'],
    legs: { hip: [6, -6.4], ankle: [40, -4] },
    lean: [6, 12],
    arm: { upper: [226, 254], fore: [228, 256] },
    tempo: EASED,
    view: { width: 200 },
    gear: [
      mat(-16, 60),
      partner({
        hip: point(-56, -28),
        lean: 8,
        legs: [
          [point(-38, -24), point(-38, -4)],
          [point(-56, -4), point(-78, -4)],
        ],
        holds: ({ hand }) => [hand],
      }),
    ],
  }),
  'standing-lateral-stretch': sideStretch(28, {}),
  'seated-overhead-stretch': sideStretch(28, {
    hip: [0, -7],
    leg: { knee: [22, -10], ankle: [2, -4] },
    arm: { hand: [[22, 34], -2.6], fold: -1 },
    view: { width: 170 },
    gear: [mat(-44, 44)],
  }),
  // The tailbone tucks under and the lower back flattens. The knees stay soft.
  'standing-pelvic-tilt': side({
    works: LOWER_BACK,
    legs: { stand: [0, -4], shin: [12, 15], thigh: [-20, -12] },
    lean: [20, -16],
    ribs: [-4, 12],
    arm: HANDS_ON_HIPS,
    tempo: EASED,
    view: { width: 180 },
    gear: [],
  }),

  'wide-stance-stiff-legs': wide({
    works: HIPS,
    hip: [0, [-45, -50]],
    depth: [0.3, 1],
    leg: {
      knee: [
        [14, 13.4],
        [-25, -27],
      ],
      ankle: [21, -4],
    },
    arm: {
      hand: [
        [12, 11.6],
        [-16, -42],
      ],
      fold: -1,
    },
    head: [0, [-4, -10.5]],
    view: { width: 180 },
    gear: [({ hand }) => ({ front: [longBar(point(0, hand.y), 46, 0, 12.8)] })],
  }),
}
