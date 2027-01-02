import { blend, point, shift } from '../body'
import type { Demonstration } from '../draw'
import { band, cable, dumbbell, frame, handle, lever, longBar, pad, pulley } from '../gear'
import { curve, side, wide, type Gear, type WideLift } from '../pose'
import { STANDING, bar, cableFrom, inBothHands, rails, wideBar } from '../setups'
import { FACING } from './presses'
import { pullUp } from './pulls'

const TRAPS = ['TRAPS'] as const

/** Straight arms, the shoulders going up toward the ears and nothing else moving. */
const shrug = (gear: Gear[], grips = 15, extra: Partial<WideLift> = {}) => {
  const out = grips - 10.6
  return wide({
    works: TRAPS,
    ...FACING,
    shrug: [0, 6.4],
    arm: { on: 'shoulder', hand: [out, Math.sqrt(35.3 ** 2 - out ** 2)], fold: -1 },
    view: { width: 190 },
    gear,
    ...extra,
  })
}
const beside = inBothHands((hand) => dumbbell(hand, 90))
/** The bar passes behind the legs. */
const behindLegs: Gear = ({ hand, farHand }) => ({
  back: [longBar(blend(hand, farHand, 0.5), 44)],
})

/** Pulled straight up in front of the body, the elbows leading and ending out to the sides. */
export const uprightRow = (gear: Gear[], grips = 6, extra: Partial<WideLift> = {}) => {
  // Measured from the shoulder. The upper arm looks shorter as it comes toward the viewer.
  const angle = (p: number) => ((178 - 100 * p) * Math.PI) / 180
  const reach = (p: number) => 18.6 - 7.8 * p
  const across = (p: number) => Math.sin(angle(p)) * reach(p)
  const down = (p: number) => -Math.cos(angle(p)) * reach(p)
  const hand = grips - 10.6
  return wide({
    works: ['TRAPS', 'SIDE_DELT'],
    ...FACING,
    arm: {
      on: 'shoulder',
      elbow: [curve(across), curve(down)],
      hand: [
        hand,
        curve(
          (p) => down(p) + Math.sqrt(Math.max(0, 289 - (across(p) - hand) ** 2)) * (1 - 0.5 * p),
        ),
      ],
    },
    view: { width: 190 },
    gear,
    ...extra,
  })
}

const SHRUG = shrug([wideBar()], 15)

export const SHRUGS: Record<string, Demonstration> = {
  'barbell-shrug': SHRUG,
  'barbell-shrug-behind-the-back': shrug([behindLegs], 15, { order: 'arms behind' }),
  'clean-shrug': SHRUG,
  'snatch-shrug': shrug([wideBar(46)], 27),
  'dumbbell-shrug': shrug([beside], 13),
  'leverage-shrug': shrug(
    [
      () => ({ back: [frame('M-26 -1V-36M26 -1V-36M-34 -1H-18M18 -1H34')] }),
      ({ hand, farHand }) => ({
        back: [lever(point(-26, -30), farHand), lever(point(26, -30), hand)],
        front: [handle(hand), handle(farHand)],
      }),
    ],
    14,
  ),
  'cable-shrugs': side({
    works: TRAPS,
    legs: STANDING,
    lean: 1,
    shrug: [0, 6],
    arm: { upper: 172, fore: 168 },
    view: { width: 180, centre: 10 },
    gear: [cableFrom(40, -8)],
  }),
  'calf-machine-shoulder-shrug': side({
    works: TRAPS,
    legs: STANDING,
    lean: 1,
    shrug: [0, 6],
    arm: { upper: 181, fore: 177 },
    view: { width: 190, centre: 10 },
    gear: [
      ({ shoulder, p }) => {
        const at = shift(shoulder, 2, -6.5 - 6 * p)
        return {
          back: [frame('M46 -1V-88M34 -1H58')],
          front: [lever(point(46, -84), at), pad(point(-5, 0), point(5, 0), 5, at)],
        }
      },
    ],
  }),
  'smith-machine-behind-the-back-shrug': side({
    works: TRAPS,
    legs: STANDING,
    lean: 2,
    shrug: [0, 6],
    arm: { upper: 196, fore: 194 },
    view: { width: 190 },
    gear: [rails(-9), ({ hand }) => ({ back: [], far: bar()({ hand } as never).front })],
  }),
  // Hanging with straight arms, only the shoulder blades pull down.
  'scapular-pull-up': pullUp(16, {
    works: TRAPS,
    rise: 6,
    shrug: [5, -1],
    arm: { hand: [16, -132], fold: 1 },
  }),

  'smith-machine-upright-row': uprightRow([
    () => ({ back: [frame('M-50 -1V-100M50 -1V-100M-58 -1H-42M42 -1H58')] }),
    wideBar(40, 9),
  ]),
  'standing-dumbbell-upright-row': uprightRow([inBothHands((hand) => dumbbell(hand))], 9),
  'upright-cable-row': uprightRow([
    ({ hand }) => ({
      back: [],
      front: [
        pulley(point(0, -4)),
        cable(point(0, -5), point(0, hand.y)),
        longBar(point(0, hand.y), 12, 0, 1.6),
      ],
    }),
  ]),
  'upright-row-with-bands': uprightRow(
    [
      ({ hand, farHand }) => ({
        far: [band(point(6, -1), hand), band(point(-6, -1), farHand)],
        front: [handle(hand), handle(farHand)],
      }),
    ],
    7,
  ),
  'upright-barbell-row': {
    ...uprightRow([wideBar()]),
    works: ['SIDE_DELT', 'FRONT_DELT', 'TRAPS'],
  },
}
