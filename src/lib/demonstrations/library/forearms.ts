import { point, shift } from '../body'
import type { Demonstration } from '../draw'
import { barbell, cable, frame, pad, plate, pulley, rope } from '../gear'
import { side, track, type Gear, type SideLift, type Track } from '../pose'
import { SEATED, STANDING, bar, dumbbells, oneDumbbell, stool, mat } from '../setups'

const FOREARMS = ['FOREARMS'] as const

/** Forearms resting on the thighs, the hands past the knees. Only the wrists move. */
const onThighs = (wrist: Track, gear: Gear[], extra: Partial<SideLift> = {}) =>
  side({
    works: FOREARMS,
    legs: SEATED,
    lean: 34,
    look: 10,
    arm: { upper: 146, fore: 95, wrist },
    view: { width: 120, centre: 6 },
    gear: [stool, ...gear],
    ...extra,
  })
const PALMS_UP = [52, -58] as const
const PALMS_DOWN = [58, -46] as const

/** Kneeling behind a bench with the forearms across it. */
const overBench = (wrist: Track, gear: Gear[]) =>
  side({
    works: FOREARMS,
    legs: { kneel: [-10, -4], thigh: -10, shin: -96 },
    foot: 66,
    lean: 26,
    look: 12,
    arm: { upper: 142, fore: 93, wrist },
    view: { width: 130, centre: 4 },
    gear: [
      mat(-36, 0),
      () => ({
        back: [frame('M14 -1V-20M4 -1H24')],
        mid: [pad(point(6, -24.6), point(20, -24.6), 5)],
      }),
      ...gear,
    ],
  })

const SEATED_UP = onThighs(PALMS_UP, [dumbbells])
const SEATED_DOWN = onThighs(PALMS_DOWN, [dumbbells])
const FREE_HAND = { farArm: { upper: 160, fore: 80 } } as const

/** The weight hangs on a string that winds round the bar. */
const roller: Gear = ({ hand, p }) => {
  const weight = shift(hand, 0, track([42, 10], p))
  return {
    back: [rope(hand, weight, 0.8)],
    front: [plate(shift(weight, 0, 6), 7), barbell(hand, 2.6)],
  }
}

/** Walking with a weight in each hand, one step after another. */
const LOW_CABLE: Gear = ({ hand }) => ({
  back: [frame('M62 -1V-30M50 -1H72')],
  mid: [cable(point(62, -8), hand), pulley(point(62, -8))],
  front: [barbell(hand, 2.4)],
})

export const WRISTS: Record<string, Demonstration> = {
  'seated-dumbbell-palms-up-wrist-curl': SEATED_UP,
  'seated-dumbbell-palms-down-wrist-curl': SEATED_DOWN,
  'seated-one-arm-dumbbell-palms-up-wrist-curl': onThighs(PALMS_UP, [oneDumbbell], FREE_HAND),
  'seated-one-arm-dumbbell-palms-down-wrist-curl': onThighs(PALMS_DOWN, [oneDumbbell], FREE_HAND),
  'seated-palm-up-barbell-wrist-curl': onThighs(PALMS_UP, [bar(8)]),
  'seated-palms-down-barbell-wrist-curl': onThighs(PALMS_DOWN, [bar(8)]),
  'cable-wrist-curl': onThighs(PALMS_UP, [LOW_CABLE], { view: { width: 150, centre: 22 } }),
  'seated-two-arm-palms-up-low-pulley-wrist-curl': onThighs(PALMS_UP, [LOW_CABLE], {
    view: { width: 150, centre: 22 },
  }),
  'palms-up-dumbbell-wrist-curl-over-a-bench': overBench(PALMS_UP, [dumbbells]),
  'palms-down-dumbbell-wrist-curl-over-a-bench': overBench(PALMS_DOWN, [dumbbells]),
  'palms-up-barbell-wrist-curl-over-a-bench': overBench(PALMS_UP, [bar(8)]),
  'palms-down-wrist-curl-over-a-bench': overBench(PALMS_DOWN, [bar(8)]),
  // The bar rolls down to the fingertips and back up.
  'finger-curls': onThighs(
    [44, -30],
    [({ hand, p }) => ({ front: [barbell(shift(hand, 2.6 * (1 - p), 2.4 * (1 - p)), 8)] })],
  ),
  'standing-palms-up-barbell-behind-the-back-wrist-curl': side({
    works: FOREARMS,
    legs: STANDING,
    lean: 2,
    arm: { upper: 196, fore: 194, wrist: [-8, 62] },
    view: { width: 180 },
    gear: [({ hand }) => ({ back: [barbell(hand, 10)] })],
  }),
  'wrist-roller': side({
    works: FOREARMS,
    legs: STANDING,
    lean: 0,
    arm: { upper: 94, fore: 90, wrist: [-16, 20, -16, 20, -16, 20, -16] },
    tempo: { out: 3, back: 3 },
    view: { width: 190, centre: 10 },
    gear: [roller],
  }),
  'plate-pinch': side({
    works: FOREARMS,
    legs: { stand: [0, -4], shin: [24, 2], thigh: [-76, -2] },
    lean: [44, 1],
    arm: { upper: [176, 180], fore: [178, 178] },
    farArm: { upper: [150, 181], fore: [60, 177] },
    view: { width: 190 },
    gear: [({ hand }) => ({ front: [plate(shift(hand, 0, 7), 8)] })],
  }),
}
