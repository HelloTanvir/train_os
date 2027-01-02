import { LENGTH, blend, point, shift } from '../body'
import type { Demonstration } from '../draw'
import {
  barbell,
  cable,
  dumbbell,
  dumbbellEnd,
  frame,
  grip,
  handle,
  lever,
  pad,
  pulley,
} from '../gear'
import { PULLS as OWN } from '../lifts/pulls'
import {
  curve,
  endOn,
  side,
  wide,
  type EndLift,
  type Gear,
  type SideLift,
  type WideLift,
} from '../pose'
import {
  CHEST_DOWN,
  CHEST_DOWN_LEAN,
  SEATED,
  bar,
  cableFrom,
  chestPad,
  dumbbells,
  inBothHands,
  levered,
  oneDumbbell,
  stool,
} from '../setups'

type Extras = Partial<SideLift>
const BACK = ['BACK'] as const
const REAR = ['REAR_DELT'] as const

/** Hinged over with a flat back, holding still while the arms pull. */
export const BENT_OVER = { stand: [0, -4], shin: 4, thigh: -32 } as const

/** Hands from hanging to a place on the trunk: how far up, and how far out. */
export const bentRow = (to: readonly [number, number], gear: Gear[], extra: Extras = {}) => {
  const lean = typeof extra.lean === 'number' ? extra.lean : 56
  const radians = (lean * Math.PI) / 180
  return side({
    works: BACK,
    legs: BENT_OVER,
    lean,
    arm: {
      on: 'trunk',
      hand: [
        [29 - 35 * Math.cos(radians), to[0]],
        [35 * Math.sin(radians), to[1]],
      ],
    },
    view: { width: 180, centre: 2 },
    gear,
    ...extra,
  })
}
const level = inBothHands((hand) => dumbbell(hand))

/** One end of the bar on the floor behind, so the weight swings up in an arc. */
const anchored =
  (far = false): Gear =>
  ({ hand, farHand }) => {
    const from = point(-62, -2)
    const at = far ? farHand : hand
    return {
      back: [],
      far: [],
      mid: [lever(from, at), barbell(shift(at, 7, 1), 10)],
      front: [handle(hand)],
    }
  }

/** Seated or kneeling pull from a high pulley to the chest. */
export const pulldown = (gear: Gear[] = [], extra: Extras = {}) =>
  side({
    works: BACK,
    legs: SEATED,
    lean: [-6, -16],
    arm: {
      on: 'shoulder',
      hand: [
        [12, 14],
        [-32.4, 2],
      ],
      upperLength: [18.6, 16],
    },
    view: { width: 210, centre: 8 },
    gear: [stool, kneePad, cableFrom(8, -118), ...gear],
    ...extra,
  })
const kneePad: Gear = () => ({
  back: [frame('M15 -37H36')],
  front: [pad(point(11, -37.4), point(16, -37.4), 5.4)],
})

/** From behind, where the width of the grip and the back both show. */
export const widePulldown = (
  from: readonly [number, number],
  to: readonly [number, number],
  bars: number,
) =>
  wide({
    works: BACK,
    hip: [0, -34],
    leg: { knee: [10, -30.4], ankle: [10.4, -5] },
    arm: {
      on: 'shoulder',
      hand: [
        [from[0], to[0]],
        [from[1], to[1]],
      ],
      fold: 1,
      upperLength: [18.4, 17],
    },
    view: { width: 210 },
    gear: [
      ({ hand, farHand }) => {
        const middle = blend(hand, farHand, 0.5)
        return {
          back: [
            frame('M0 -1V-20M-14 -1H14M-16 -124H16'),
            pad(point(-10, -26.4), point(10, -26.4)),
            cable(point(0, -122), middle),
            pulley(point(0, -122)),
            grip(middle, bars),
          ],
        }
      },
    ],
  })

/** Hanging from a bar, from behind. */
export const pullUp = (
  grips: number,
  { works = BACK, rise = 25, gear = [], ...extra }: Partial<WideLift> & { rise?: number } = {},
) => {
  // As low as straight arms allow at this width.
  const low = -132 + Math.sqrt(35.4 ** 2 - (grips - 10.6) ** 2) + LENGTH.torso - 2.6
  return wide({
    works,
    hip: [0, [low, low - rise]],
    leg: {
      knee: [5, [low + 24.6, low + 24.6 - rise]],
      ankle: [3.8, [low + 49, low + 49 - rise]],
    },
    arm: { hand: [grips, -132], fold: 1, upperLength: [18.6, 18, 17] },
    view: { width: 236 },
    gear: [() => ({ back: [frame('M-52 -1V-132H52V-1')] }), ...gear],
    ...extra,
  })
}

export const row = (from: readonly [number, number], gear: Gear[], extra: Extras = {}) =>
  side({
    works: BACK,
    legs: { hip: [-16, -23], ankle: [29, -13] },
    foot: -68,
    lean: 1,
    arm: {
      on: 'shoulder',
      hand: [
        [32, 7],
        [from[0], from[1]],
      ],
    },
    view: { width: 190, centre: 20 },
    gear: [
      () => ({
        back: [
          frame('M-16 -1V-13M-28 -1H44'),
          pad(point(-27, -15), point(8, -15)),
          pad(point(31, -4), point(38, -22), 3),
        ],
      }),
      ...gear,
    ],
    ...extra,
  })

/** Lying chest down on a high bench, pulling the weight up under it. */
const benchPull = (gear: Gear[], extra: Extras = {}) =>
  side({
    works: BACK,
    legs: { hip: [-16, -46], thigh: -92, shin: -92 },
    foot: 90,
    lean: 90,
    arm: {
      on: 'shoulder',
      hand: [
        [1, -9],
        [34.6, 12],
      ],
    },
    view: { width: 180, centre: -14 },
    gear: [
      () => ({
        back: [
          frame('M-46 -1V-36M4 -1V-36M-54 -1H-38M-4 -1H12'),
          pad(point(-58, -38), point(14, -38)),
        ],
      }),
      ...gear,
    ],
    ...extra,
  })

/** Arms hanging, then out to the sides, from past the lifter's head. */
export const rearRaise = (extra: Partial<EndLift> & { gear: Gear[] }) =>
  endOn({
    works: REAR,
    height: -62,
    faceUp: false,
    legs: 'standing',
    arm: { upper: [176, 88], fore: [184, 80] },
    view: { width: 170 },
    ...extra,
  })
const ends = inBothHands((hand) => dumbbellEnd(hand))
const padUnder =
  (height: number): Gear =>
  () => ({
    back: [frame(`M0 -1V${height + 9}M-14 -1H14`)],
    far: [pad(point(-7, height + 8.6), point(7, height + 8.6), 5)],
  })

export const PULLS: Record<string, Demonstration> = {
  'bent-over-barbell-row': bentRow([13, 8.5], [bar()]),
  'reverse-grip-bent-over-rows': bentRow([9, 8.5], [bar()]),
  'bent-over-two-dumbbell-row': bentRow([13, 6], [dumbbells]),
  'bent-over-two-dumbbell-row-with-palms-in': bentRow([12, 5], [level]),
  'bent-over-one-arm-long-bar-row': bentRow([13, 8.5], [anchored()], {
    farArm: { hand: [14, -33], fold: 1 },
  }),
  'one-arm-long-bar-row': bentRow([13, 8.5], [anchored()], {
    farArm: { hand: [14, -33], fold: 1 },
  }),
  'bent-over-two-arm-long-bar-row': bentRow([14, 9.5], [anchored()]),
  't-bar-row-with-handle': bentRow([14, 9.5], [anchored()], { lean: 48 }),
  'straight-bar-bench-mid-rows': bentRow(
    [13, 8.5],
    [() => ({ back: [frame('M0 -1V-10M26 -1V-10'), pad(point(-8, -12), point(34, -12))] }), bar(9)],
    {
      legs: { stand: [-18, -4], shin: 4, thigh: -32 },
      lean: 66,
    },
  ),
  'one-arm-dumbbell-row': OWN['single-arm-dumbbell-row'],
  'dumbbell-incline-row': side({
    works: BACK,
    legs: CHEST_DOWN,
    foot: 30,
    lean: CHEST_DOWN_LEAN,
    arm: {
      on: 'shoulder',
      hand: [
        [1, -10],
        [35, 14],
      ],
    },
    view: { width: 170, centre: -4 },
    gear: [chestPad(), level],
  }),
  'lying-cambered-barbell-row': benchPull([bar(10)]),
  'lying-t-bar-row': side({
    works: BACK,
    legs: CHEST_DOWN,
    foot: 30,
    lean: CHEST_DOWN_LEAN,
    arm: {
      on: 'shoulder',
      hand: [
        [13, -3],
        [31, 15],
      ],
    },
    view: { width: 170, centre: 2 },
    gear: [
      chestPad(),
      ({ hand }) => ({
        mid: [lever(point(-20, -12), hand), barbell(shift(hand, 6, 2), 9)],
        front: [handle(hand)],
      }),
    ],
  }),
  'seated-cable-rows': OWN['seated-cable-row'],
  'seated-one-arm-cable-pulley-rows': row([14.6, 16], [cableFrom(66, -37)], {
    farArm: { hand: [6, -28], fold: 1 },
  }),
  'elevated-cable-rows': row([8, 13], [cableFrom(66, -62)]),
  'shotgun-row': side({
    works: BACK,
    legs: { hip: [-10, -48], ankle: [14, -4] },
    farLeg: { ankle: [-34, -7], foot: 30 },
    lean: [34, 22],
    arm: {
      on: 'shoulder',
      hand: [
        [32, 3],
        [14, 20],
      ],
    },
    farArm: { hand: [9, -46], fold: 1 },
    view: { width: 190, centre: 16 },
    gear: [cableFrom(70, -38)],
  }),
  'kneeling-high-pulley-row': kneelingRow([]),
  'kneeling-single-arm-high-pulley-row': kneelingRow([], {
    farArm: { upper: 181, fore: 170 },
  }),
  'leverage-high-row': side({
    works: BACK,
    legs: SEATED,
    lean: [4, -4],
    arm: {
      on: 'shoulder',
      hand: [
        [30, 9],
        [-17, 5],
      ],
    },
    view: { width: 200, centre: 10 },
    gear: [
      stool,
      levered(point(50, -108), 'M50 -1V-108M38 -1H62'),
      () => ({ mid: [pad(point(3.4, -43), point(4, -33))] }),
    ],
  }),
  'leverage-iso-row': OWN['chest-supported-row'],

  'wide-grip-lat-pulldown': widePulldown([18, -29], [22, -1], 34),
  'close-grip-front-lat-pulldown': pulldown(),
  'v-bar-pulldown': pulldown(),
  'underhand-cable-pulldowns': pulldown([], {
    arm: {
      on: 'shoulder',
      hand: [
        [11, 12],
        [-33, 5],
      ],
    },
  }),
  'one-arm-lat-pulldown': pulldown([], { farArm: { hand: [8, -31], fold: 1 } }),
  // The arms start crossed over the head and finish out to the sides.
  'full-range-of-motion-lat-pulldown': wide({
    works: BACK,
    hip: [0, -34],
    leg: { knee: [10, -30.4], ankle: [10.4, -5] },
    arm: {
      on: 'shoulder',
      hand: [
        [0, 12, 14],
        [-34.6, -26, 1],
      ],
      fold: 1,
      upperLength: [18.6, 17],
    },
    view: { width: 210 },
    gear: [
      ({ hand, farHand }) => ({
        back: [
          frame('M0 -1V-20M-14 -1H14M-40 -124H40'),
          pad(point(-10, -26.4), point(10, -26.4)),
          cable(point(-30, -122), farHand),
          cable(point(30, -122), hand),
          pulley(point(-30, -122)),
          pulley(point(30, -122)),
        ],
        front: [handle(farHand), handle(hand)],
      }),
    ],
  }),
  pullups: pullUp(24),
  'v-bar-pullup': side({
    works: BACK,
    legs: {
      shoulder: [
        [0, -7],
        [-97, -117],
      ],
      thigh: 176,
      shin: 236,
    },
    foot: 60,
    lean: [0, -12],
    nod: -8,
    arm: { hand: [3, -132], fold: 1 },
    view: { width: 236 },
    gear: [({ hand }) => ({ back: [frame('M-46 -1V-134H46V-1')], front: [handle(hand)] })],
  }),

  'face-pull': OWN['cable-face-pull'],
  'barbell-rear-delt-row': bentRow([27, 9], [bar()], {
    works: REAR,
    lean: 64,
    arm: {
      on: 'shoulder',
      elbow: [
        [0, -3],
        [18.6, -6],
      ],
      hand: [
        [0.4, 6],
        [35.4, 9],
      ],
    },
  }),
  'bent-over-dumbbell-rear-delt-raise-with-head-on-bench': rearRaise({ gear: [ends] }),
  'seated-bent-over-rear-delt-raise': rearRaise({
    height: -48,
    legs: 'seated',
    gear: [ends],
    view: { width: 160 },
  }),
  'reverse-flyes': rearRaise({ height: -60, legs: 'hidden', gear: [padUnder(-60), ends] }),
  'reverse-flyes-with-external-rotation': rearRaise({
    height: -60,
    legs: 'hidden',
    gear: [padUnder(-60), ends],
  }),
  'dumbbell-lying-rear-lateral-raise': rearRaise({
    height: -50,
    legs: 'hidden',
    gear: [padUnder(-50), ends],
  }),
  'lying-rear-delt-raise': rearRaise({
    height: -50,
    legs: 'hidden',
    gear: [padUnder(-50), ends],
  }),
  'dumbbell-lying-one-arm-rear-lateral-raise': rearRaise({
    height: -50,
    legs: 'hidden',
    gear: [padUnder(-50), oneDumbbell],
    otherArm: { upper: 168, fore: 196 },
    rests: 'arm',
  }),
  'bent-over-low-pulley-side-lateral': rearRaise({
    arm: { upper: [200, 88], fore: [212, 80] },
    otherArm: { hand: [8, -32], fold: -1, upperLength: 17, foreLength: 15 },
    rests: 'arm',
    gear: [
      ({ hand }) => ({
        back: [frame('M-66 -1V-90M-76 -1H-56'), pulley(point(-66, -8))],
        front: [cable(point(-66, -8), hand), handle(hand)],
      }),
    ],
  }),
  // The cables cross, so each hand pulls away from the far pulley.
  'cable-rear-delt-fly': wide({
    works: REAR,
    hip: [0, -54],
    leg: { knee: [6.6, -28.8], ankle: [7.8, -4] },
    arm: {
      on: 'shoulder',
      elbow: [curve((p) => 18 * Math.sin(((8 + 82 * p) * Math.PI) / 180)), [1, 0]],
      hand: [curve((p) => 35 * Math.sin(((-4 + 92 * p) * Math.PI) / 180)), [2, 0]],
    },
    order: 'arms behind',
    view: { width: 200 },
    gear: [
      ({ hand, farHand }) => ({
        back: [
          frame('M-76 -1V-104M76 -1V-104M-86 -1H-66M66 -1H86'),
          cable(point(-76, -98), hand),
          cable(point(76, -98), farHand),
          pulley(point(-76, -98)),
          pulley(point(76, -98)),
          handle(farHand),
          handle(hand),
        ],
      }),
    ],
  }),
  // On the side, the top arm swings up from in front of the chest.
  'lying-one-arm-lateral-raise': wide({
    works: REAR,
    hip: [16, -38],
    lean: -90,
    tilt: -90,
    leg: { knee: [38, -34], ankle: [60, -36] },
    otherLeg: { knee: [-38, -31], ankle: [-60, -32] },
    arm: { on: 'shoulder', elbow: [0, [14, 6, -18]], hand: [0, [30, 14, -34.6]] },
    otherArm: { on: 'floor', hand: [26, -40], fold: 1, upperLength: 14, foreLength: 12 },
    rests: 'arm',
    view: { width: 180, centre: 6 },
    gear: [
      () => ({
        back: [
          frame('M-14 -1V-25M44 -1V-25M-22 -1H-6M36 -1H52'),
          pad(point(-34, -27), point(60, -27)),
        ],
      }),
      oneDumbbell,
    ],
  }),

  'weighted-pull-ups': OWN['weighted-pull-up'],
}

function kneelingRow(gear: Gear[], extra: Extras = {}) {
  return side({
    works: BACK,
    legs: { kneel: [-8, -4], thigh: -4, shin: -98 },
    lean: [6, -4],
    arm: {
      on: 'shoulder',
      hand: [
        [17, 8],
        [-30, 8],
      ],
    },
    view: { width: 210, centre: 12 },
    gear: [cableFrom(46, -112), ...gear],
    ...extra,
  })
}
