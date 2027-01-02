import { point, step } from '../body'
import type { Demonstration } from '../draw'
import { dumbbell, frame, handle, lever, pad } from '../gear'
import { side, wide, type Gear, type SideLift, type Track } from '../pose'
import {
  CHEST_DOWN,
  CHEST_DOWN_LEAN,
  INCLINE,
  ON_INCLINE,
  SEATED,
  STANDING,
  bar,
  cableFrom,
  cablesFrom,
  chair,
  chestPad,
  dumbbells,
  flatBench,
  inBothHands,
  mat,
  oneDumbbell,
  stool,
  wideBar,
} from '../setups'

const HANGING = { upper: 181, fore: 177 } as const

export function curl(
  lift: Omit<SideLift, 'works' | 'arm'> & { upper?: Track; fore?: Track } & Partial<SideLift>,
) {
  const { upper = 182, fore = [174, 22], ...rest } = lift
  return side({ works: ['BICEPS'], upperArmOnTop: true, arm: { upper, fore }, ...rest })
}

export const standing = { legs: STANDING, lean: 1, view: { width: 190, centre: 8 } } as const
const onSeat = { legs: SEATED, lean: -3, view: { width: 160 } } as const
/** One arm up while the other goes down. */
const alternating = { farArm: { upper: 182, fore: [22, 174] } } as const
export const LOW_PULLEY = cableFrom(46, -8)

/** From the front, where the width of the grip shows. The forearms swing toward the viewer. */
export const frontCurl = (
  grips: number,
  elbows: number,
  gear: Gear[],
  seated = false,
): Demonstration => {
  const forearm = Math.sqrt(16.9 ** 2 - (grips - 10.6 - elbows) ** 2)
  return wide({
    works: ['BICEPS'],
    hip: seated ? [0, -34] : [0, -54],
    leg: seated ? { knee: [12, -30], ankle: [13, -5] } : { knee: [6.6, -28.8], ankle: [7.8, -4] },
    arm: {
      on: 'shoulder',
      elbow: [elbows, 18],
      hand: [grips - 10.6, [18 + forearm, 18 - forearm * 0.9]],
    },
    view: { width: seated ? 150 : 180 },
    order: seated ? 'legs in front' : undefined,
    gear,
  })
}

const PREACHER: Gear = () => ({
  back: [frame('M-14 -1V-24M-24 -1H30M22 -1V-34L12 -44'), pad(point(-22, -25.2), point(-6, -25.2))],
  mid: [pad(step(point(-8, -61.4), 157, 10), step(point(-8, -61.4), 143, 34))],
})
export const preacher = (gear: Gear[], extra: Partial<SideLift> = {}) =>
  curl({
    legs: { hip: [-14, -33], ankle: [8, -6] },
    lean: 12,
    look: 10,
    upper: 134,
    fore: [126, 8],
    upperArmOnTop: false,
    view: { width: 160, centre: 4 },
    gear: [PREACHER, ...gear],
    ...extra,
  })

/** Chest on a sloping pad, the upper arms hanging straight down. */
const proneIncline = (gear: Gear[]) =>
  curl({
    legs: CHEST_DOWN,
    lean: CHEST_DOWN_LEAN,
    foot: 30,
    upper: 180,
    fore: [176, 42],
    view: { width: 170, centre: -4 },
    gear: [chestPad(), ...gear],
  })

export const incline = (extra: Partial<SideLift>) =>
  curl({
    legs: ON_INCLINE,
    lean: INCLINE + 12,
    upper: 181,
    fore: [178, 14],
    view: { width: 160, centre: 4 },
    gear: [inclineSeat, dumbbells],
    ...extra,
  })
export const inclineSeat: Gear = (body) => ({
  back: [
    frame('M6 -1V-20M-22 -1L-8 -34M-26 -1H14'),
    pad(point(3, -20.4), point(18, -20.4)),
    pad(step(step(body.hip, -40, -1), -130, 8.2), step(step(body.hip, -40, 42), -130, 8.2)),
  ],
})

/** On the back with the arms straight up, curling a high cable down toward the forehead. */
const highPulley = curl({
  legs: { hip: [28.4, -31.5], thigh: 82, shin: 194 },
  lean: -92,
  upper: 2,
  fore: [-6, -138],
  upperArmOnTop: false,
  view: { width: 220, centre: -6 },
  gear: [flatBench, cableFrom(-58, -110)],
})

/** Sitting or standing bent over, one elbow braced, curling toward the shoulder. */
const concentration = (gear: Gear[], extra: Partial<SideLift> = {}) =>
  curl({
    legs: SEATED,
    lean: 44,
    upper: 176,
    fore: [172, 48],
    farArm: { hand: [20, -32], fold: 1 },
    view: { width: 150, centre: 4 },
    gear: [stool, ...gear],
    ...extra,
  })

const pinkiesOut = inBothHands((hand) => dumbbell(hand))

export const CURLS: Record<string, Demonstration> = {
  'close-grip-ez-bar-curl': frontCurl(5, -1.5, [wideBar(28, 8)]),
  'close-grip-standing-barbell-curl': frontCurl(5, -1.5, [wideBar()]),
  'ez-bar-curl': curl({ ...standing, gear: [bar(9)] }),
  'wide-grip-standing-barbell-curl': frontCurl(21, 4, [wideBar()]),
  'reverse-barbell-curl': curl({ ...standing, gear: [bar(10)] }),
  'dumbbell-bicep-curl': curl({ ...standing, gear: [dumbbells] }),
  'dumbbell-alternate-bicep-curl': curl({ ...standing, ...alternating, gear: [dumbbells] }),
  'standing-inner-biceps-curl': frontCurl(24, 3, [pinkiesOut]),
  'seated-dumbbell-inner-biceps-curl': frontCurl(24, 3, [pinkiesOut], true),
  'seated-dumbbell-curl': curl({ ...onSeat, gear: [chair(-3), dumbbells] }),
  'zottman-curl': curl({ ...standing, gear: [dumbbells] }),
  'standing-biceps-cable-curl': curl({ ...standing, gear: [LOW_PULLEY] }),
  'reverse-cable-curl': curl({ ...standing, gear: [LOW_PULLEY] }),
  'standing-one-arm-cable-curl': curl({ ...standing, farArm: HANGING, gear: [LOW_PULLEY] }),
  'high-cable-curls': highPulley,
  'lying-close-grip-bar-curl-on-high-pulley': highPulley,
  'lying-cable-curl': curl({
    legs: { hip: [14, -6], thigh: 90, shin: 91 },
    lean: -90,
    upper: 96,
    fore: [92, -32],
    view: { width: 180, centre: 20 },
    gear: [mat(-34, 60), cableFrom(88, -9)],
  }),
  'lying-high-bench-barbell-curl': curl({
    legs: { hip: [-16, -46], thigh: -92, shin: -92 },
    foot: 90,
    lean: 90,
    upper: 180,
    fore: [178, 36],
    view: { width: 180, centre: -14 },
    gear: [
      () => ({
        back: [
          frame('M-46 -1V-36M8 -1V-36M-54 -1H-38M0 -1H16'),
          pad(point(-58, -38), point(18, -38)),
        ],
      }),
      bar(9),
    ],
  }),
  'lying-supine-dumbbell-curl': curl({
    legs: { hip: [28.4, -41.5], thigh: 90, shin: 196 },
    lean: -92,
    foot: 30,
    upper: 138,
    fore: [140, 4],
    view: { width: 170, centre: 12 },
    gear: [
      () => ({ back: [frame('M-14 -1V-32M30 -1V-32'), pad(point(-16, -34.2), point(36, -34.2))] }),
      dumbbells,
    ],
  }),
  'machine-bicep-curl': preacher([
    ({ elbow, hand }) => ({ mid: [lever(elbow, hand)], front: [handle(hand)] }),
  ]),
  'overhead-cable-curl': wide({
    works: ['BICEPS'],
    hip: [0, -54],
    leg: { knee: [6.6, -28.8], ankle: [7.8, -4] },
    arm: { upper: 88, fore: [84, -44] },
    view: { width: 200 },
    gear: [cablesFrom(76, -92)],
  }),

  'alternate-incline-dumbbell-curl': incline({ farArm: { upper: 181, fore: [14, 178] } }),
  'flexor-incline-dumbbell-curls': incline({}),
  'incline-inner-biceps-curl': frontCurl(25, 4, [pinkiesOut], true),
  'barbell-curls-lying-against-an-incline': proneIncline([bar(9)]),
  'dumbbell-prone-incline-curl': proneIncline([dumbbells]),
  'spider-curl': proneIncline([bar(8)]),
  'cable-preacher-curl': preacher([cableFrom(52, -9)], { view: { width: 180, centre: 10 } }),
  'machine-preacher-curls': preacher([
    ({ elbow, hand }) => ({ mid: [lever(elbow, hand)], front: [handle(hand)] }),
  ]),
  'one-arm-dumbbell-preacher-curl': preacher([oneDumbbell], {
    farArm: { hand: [14, -42], fold: 1 },
  }),
  'reverse-barbell-preacher-curls': preacher([bar(8)]),
  'two-arm-dumbbell-preacher-curl': preacher([dumbbells]),
  'zottman-preacher-curl': preacher([dumbbells]),
  'standing-one-arm-dumbbell-curl-over-incline-bench': curl({
    legs: { stand: [-16, -4], shin: 3, thigh: -2 },
    lean: 14,
    look: 12,
    upper: 140,
    fore: [134, 10],
    upperArmOnTop: false,
    farArm: { hand: [12, -60], fold: 1 },
    view: { width: 180, centre: 6 },
    gear: [
      () => ({
        back: [frame('M28 -1V-30M44 -1V-20M4 -1H50')],
        mid: [pad(point(1, -74), point(38, -26))],
      }),
      oneDumbbell,
    ],
  }),
  'concentration-curls': concentration([oneDumbbell]),
  'seated-close-grip-concentration-barbell-curl': concentration([bar(9)], { farArm: undefined }),
  'standing-concentration-curl': curl({
    legs: { stand: [0, -4], shin: 8, thigh: -34 },
    lean: 74,
    upper: 178,
    fore: [176, 46],
    farArm: { hand: [13, -33], fold: 1 },
    view: { width: 170 },
    gear: [oneDumbbell],
  }),
  // The bar brushes the trunk all the way up, so the elbows travel back.
  'drag-curl': curl({
    ...standing,
    arm: { on: 'shoulder', hand: [8, [34.2, 14]], fold: 1 },
    gear: [bar(10)],
  }),
}
