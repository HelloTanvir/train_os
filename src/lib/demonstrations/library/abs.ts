import { onTrunk, point } from '../body'
import { type Demonstration, LIFTING_FIRST } from '../draw'
import { barbell, cable, frame, handle, lever, pad, pulley } from '../gear'
import { ARMS_AND_ABS } from '../lifts/arms'
import { side, wide, type Gear, type SideLift, type WideLift } from '../pose'
import {
  DECLINE,
  ON_DECLINE,
  SEATED,
  cableFrom,
  declineBench,
  flatBench,
  mat,
  stool,
} from '../setups'

type Extras = Partial<SideLift>
const WORKS = ['ABS'] as const

/** Fingers at the back of the head, the elbow pointing partly at the viewer. */
export const HANDS_AT_HEAD = {
  on: 'head',
  hand: [0, -4],
  fold: -1,
  upperLength: 12,
  foreLength: 11,
} as const
const ALONG_THE_FLOOR = { upper: 94, fore: 91 } as const
const FLOOR = mat(-32, 24)
const KNEES_BENT = { hip: [14, -6], ankle: [46, -4] } as const

/** Lying down. The pelvis stays and the ribs curl toward it. */
export const crunch = (extra: Extras = {}) =>
  side({
    works: WORKS,
    legs: KNEES_BENT,
    lean: -90,
    ribs: [-90, -52],
    arm: HANDS_AT_HEAD,
    view: { width: 150, centre: 4 },
    gear: [FLOOR],
    ...extra,
  })

/** Lying down. The ribs stay and the legs and pelvis come up. */
export const legRaise = (
  thigh: SideLift['lean'],
  shin: SideLift['lean'],
  lean: SideLift['lean'] = -90,
  extra: Extras = {},
) =>
  side({
    works: WORKS,
    legs: { shoulder: [-15, -6.2], thigh, shin },
    lean,
    ribs: -90,
    arm: ALONG_THE_FLOOR,
    view: { width: 170, centre: 14 },
    gear: [FLOOR],
    ...extra,
  })
/** The same on a flat bench, holding on beside the head. */
const ON_BENCH_FLAT: Extras = {
  arm: { on: 'head', hand: [2, -4], fold: -1, upperLength: 12, foreLength: 11 },
  gear: [flatBench],
  view: { width: 190, centre: 20 },
}
const benchRaise = (thigh: SideLift['lean'], shin: SideLift['lean'], lean?: SideLift['lean']) =>
  legRaise(thigh, shin, lean, {
    ...ON_BENCH_FLAT,
    legs: { shoulder: [-2, -32.5], thigh, shin },
  })

/** Hanging from a bar by straight arms. */
export const hangingRaise = (
  thigh: SideLift['lean'],
  shin: SideLift['lean'],
  lean: SideLift['lean'],
  extra: Extras = {},
) =>
  side({
    works: WORKS,
    legs: { shoulder: [[0, -3], -97], thigh, shin },
    lean,
    ribs: [1, -6],
    arm: { hand: [0, -132], fold: 1 },
    view: { width: 230, centre: 6 },
    gear: [({ hand }) => ({ back: [frame('M-40 -1V-132H12M-50 -1H-30')], front: [handle(hand)] })],
    ...extra,
  })

/** The bar rolls away on the floor and the trunk follows it out. */
export const rollout = (
  legs: SideLift['legs'],
  lean: readonly [number, number],
  hands: readonly number[],
  gear: Gear[],
  extra: Extras = {},
) =>
  side({
    works: WORKS,
    tempo: LIFTING_FIRST,
    legs,
    lean,
    arm: { hand: [hands, -9], fold: 1 },
    view: { width: 180, centre: 26 },
    gear: [...gear, ({ hand }) => ({ front: [barbell(hand, 9)] })],
    ...extra,
  })

/** Sitting on the end of a bench, leaning back on the hands. */
const seatedTuck = side({
  works: WORKS,
  legs: { hip: [6, -31], thigh: [88, 26], shin: [92, 148] },
  lean: [-42, -18],
  arm: { hand: [-16, -26], fold: 1 },
  view: { width: 170, centre: 14 },
  gear: [
    () => ({ back: [frame('M-26 -1V-22M6 -1V-22'), pad(point(-32, -24.2), point(12, -24.2))] }),
  ],
})

/** Lying on one side, seen from the front: the top leg and the ribs lift toward each other. */
const sideLying = (extra: Partial<WideLift>) =>
  wide({
    works: WORKS,
    hip: [6, -8],
    lean: [-88, -66],
    tilt: -90,
    leg: { knee: [30, -10], ankle: [54, -7] },
    otherLeg: { knee: [-30, -4.4], ankle: [-54, -3.6] },
    arm: { on: 'shoulder', hand: [-12, 3], fold: 1, upperLength: 13, foreLength: 12 },
    otherArm: { on: 'shoulder', hand: [-16, -10], fold: 1, upperLength: 14, foreLength: 13 },
    view: { width: 150, centre: 8 },
    gear: [mat(-38, 30)],
    ...extra,
  })

/** Legs on the low end of a sloping bench, hooked under the pads. */
const declineCrunch = (ribs: number, lean: SideLift['lean'] = DECLINE) =>
  crunch({
    legs: ON_DECLINE,
    lean,
    ribs: [DECLINE, ribs],
    gear: [declineBench],
    view: { width: 160, centre: 10 },
  })

export const ABS: Record<string, Demonstration> = {
  crunches: crunch(),
  'crunch-hands-overhead': crunch({
    arm: { on: 'head', hand: [20, 1], fold: -1 },
    view: { width: 160, centre: 0 },
  }),
  'cross-body-crunch': crossBody(),
  'tuck-crunch': crunch({ legs: { hip: [14, -6], thigh: 8, shin: 92 } }),
  'oblique-crunches': crunch({
    legs: { hip: [14, -6], thigh: 20, shin: 92 },
    farArm: ALONG_THE_FLOOR,
    gear: [
      FLOOR,
      () => ({ back: [frame('M40 -1V-18M58 -1V-18'), pad(point(36, -21), point(62, -21))] }),
    ],
  }),
  'oblique-crunches-on-the-floor': sideLying({
    lean: [-88, -66],
    leg: { knee: [26, -15], ankle: [40, -6] },
    otherLeg: { knee: [-26, -7], ankle: [-44, -3.6] },
  }),
  'side-jackknife': sideLying({
    lean: [-86, -58],
    leg: {
      knee: [
        [30, 27],
        [-10, -26],
      ],
      ankle: [
        [54, 47],
        [-7, -41],
      ],
    },
  }),
  'decline-crunch': declineCrunch(-72),
  'decline-oblique-crunch': declineCrunch(-20, [DECLINE, -34]),
  'decline-reverse-crunch': side({
    works: WORKS,
    legs: { shoulder: [-18, -46], thigh: [112, 10], shin: [118, 30] },
    lean: [-60, -24],
    ribs: -62,
    arm: { on: 'head', hand: [5, -4], fold: -1, upperLength: 12, foreLength: 11 },
    view: { width: 180, centre: 12 },
    gear: [
      () => ({
        back: [frame('M-26 -1V-46M22 -1V-22M-34 -1H32'), pad(point(-32, -61), point(22, -21.4))],
      }),
    ],
  }),
  'bent-knee-hip-raise': legRaise([40, -14], [138, 60], [-90, -124]),
  'reverse-crunch': legRaise([4, -38], [92, 34], [-90, -126]),
  'cable-reverse-crunch': legRaise([22, -36], [96, 50], [-90, -124], {
    gear: [
      FLOOR,
      ({ ankle }) => ({
        back: [frame('M86 -1V-30M76 -1H96')],
        front: [cable(point(86, -9), ankle), pulley(point(86, -9))],
      }),
    ],
    view: { width: 190, centre: 26 },
  }),
  'leg-pull-in': legRaise([88, -8], [90, 64], [-90, -104]),
  'flat-bench-leg-pull-in': benchRaise([90, 0], [91, 96], [-90, -98]),
  'flat-bench-lying-leg-raise': benchRaise([92, 6], [92, 8]),
  'seated-flat-bench-leg-pull-in': seatedTuck,
  'seated-leg-tucks': seatedTuck,
  // Hands and feet meet over the hips.
  'jackknife-sit-up': side({
    works: WORKS,
    legs: { hip: [8, -6.4], thigh: [90, 42], shin: [91, 42] },
    lean: [-90, -46],
    ribs: [-90, -24],
    arm: { upper: [-90, 52], fore: [-88, 52] },
    view: { width: 190, centre: 2 },
    gear: [mat(-52, 30)],
  }),
  'hanging-pike': hangingRaise([178, 20], [180, 16], [1, -52]),

  'ab-crunch-machine': side({
    works: WORKS,
    legs: SEATED,
    lean: [-4, 6],
    ribs: [-4, 50],
    arm: { on: 'trunk', hand: [38, 9], fold: 1, upperLength: 15, foreLength: 14 },
    view: { width: 180, centre: 4 },
    gear: [
      stool,
      ({ hand, hip }) => ({
        back: [
          frame('M-30 -1V-66M-38 -1H-18'),
          pad(onTrunk(hip, -4, 2, -8.2), onTrunk(hip, -4, 22, -8.2)),
          lever(point(-30, -66), hand),
        ],
        front: [handle(hand)],
      }),
    ],
  }),
  'rope-crunch': ARMS_AND_ABS['cable-crunch'],
  'standing-rope-crunch': side({
    works: WORKS,
    legs: { stand: [0, -4], shin: 3, thigh: [-4, -18] },
    lean: [4, 34],
    ribs: [4, 92],
    arm: { on: 'head', hand: [2, 6], fold: 1, upperLength: 15, foreLength: 14 },
    view: { width: 210, centre: -4 },
    gear: [cableFrom(-34, -114)],
  }),
  'cable-seated-crunch': side({
    works: WORKS,
    legs: SEATED,
    lean: [0, 22],
    ribs: [0, 74],
    arm: { on: 'head', hand: [2, 6], fold: 1, upperLength: 15, foreLength: 14 },
    view: { width: 190, centre: -6 },
    gear: [stool, cableFrom(-40, -100)],
  }),

  'barbell-ab-rollout-on-knees': rollout(
    { kneel: [0, -4], thigh: [5, 52], shin: -99 },
    [58, 93],
    [27, 83],
    [mat(-26, 10)],
    { foot: 62 },
  ),
  'barbell-ab-rollout': rollout(
    { stand: [-34, [-4, -7]], shin: [8, 62], thigh: [8, 62] },
    [120, 78],
    [6, 61],
    [],
    { foot: [0, 52], view: { width: 180, centre: 14 } },
  ),
  'barbell-rollout-from-bench': rollout(
    { kneel: [-10, -28], thigh: [4, 62], shin: -93 },
    [106, 100],
    [20, 41, 64],
    [() => ({ back: [frame('M-36 -1V-20M-8 -1V-20'), pad(point(-40, -22), point(-4, -22))] })],
    { foot: 76, view: { width: 190, centre: 14 } },
  ),
}

function crossBody(): Demonstration {
  return crunch({
    legs: {
      hip: [14, -6],
      ankle: [
        [46, 30],
        [-4, -38],
      ],
    },
    farLeg: { ankle: [48.6, -5.2] },
    ribs: [-90, -46],
    farArm: {
      on: 'head',
      hand: [
        [1, 1],
        [-3, 1],
      ],
      fold: 1,
      upperLength: [12, 18],
      foreLength: [11, 14],
    },
  })
}
