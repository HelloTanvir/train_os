import { point } from '../body'
import type { Demonstration } from '../draw'
import { cable, dumbbell, dumbbellEnd, frame, handle, pad, pulley } from '../gear'
import { RAISES as OWN } from '../lifts/raises'
import { wide, type Gear, type WideLift } from '../pose'
import { inBothHands } from '../setups'

const SIDE = ['SIDE_DELT'] as const

export const STAND = { hip: [0, -54], leg: { knee: [6.6, -28.8], ankle: [7.8, -4] } } as const
const SIT = {
  hip: [0, -34],
  leg: { knee: [10, -30.4], ankle: [10.4, -5] },
  order: 'legs in front',
} as const
const AWAY = { upper: [172, 91], fore: [170, 83] } as const

/** Turns from hanging to level as the arm comes up. */
const level = inBothHands((hand, { p }) => dumbbell(hand, 80 - 80 * p))
const nearLevel: Gear = ({ hand, p }) => ({ front: [dumbbell(hand, 80 - 80 * p)] })

export const lateral = (extra: Partial<WideLift> = {}) =>
  wide({ works: SIDE, ...STAND, arm: AWAY, gear: [level], ...extra })

export const LATERALS: Record<string, Demonstration> = {
  'side-lateral-raise': OWN['dumbbell-lateral-raise'],
  'seated-side-lateral-raise': lateral({ ...SIT, view: { width: 160 } }),
  'one-arm-side-laterals': lateral({
    gear: [
      nearLevel,
      () => ({ back: [frame('M-34 -1V-46M-42 -1H-24')], front: [] }),
      ({ farHand }) => ({ front: [handle(farHand)] }),
    ],
    otherArm: { hand: [33, -56], fold: 1 },
    rests: 'arm',
  }),
  // Out to the sides, around to the front at shoulder height, and down again.
  'side-laterals-to-front-raise': lateral({
    arm: {
      on: 'shoulder',
      elbow: [
        [3, 13, 18.2, 13, 3],
        [18, 13, 0, 0, 0],
      ],
      hand: [
        [5, 25, 35, 22, 1],
        [35, 24, -2, -2, -2],
      ],
    },
    tempo: { out: 2.4, back: 2.4 },
  }),
  'cable-seated-lateral-raise': lateral({
    ...SIT,
    view: { width: 190 },
    arm: { upper: [186, 91], fore: [200, 83] },
    gear: [
      ({ hand, farHand }) => ({
        back: [frame('M-66 -1V-90M66 -1V-90M-76 -1H-56M56 -1H76')],
        front: [
          cable(point(-66, -8), hand),
          cable(point(66, -8), farHand),
          pulley(point(-66, -8)),
          pulley(point(66, -8)),
          handle(farHand),
          handle(hand),
        ],
      }),
    ],
  }),
  // Lying on one side against an incline, the top arm lifts away from the body.
  'one-arm-incline-lateral-raise': wide({
    works: SIDE,
    hip: [14, -32],
    lean: -50,
    tilt: -50,
    leg: { knee: [34, -18], ankle: [56, -6] },
    otherLeg: { knee: [-30, -12], ankle: [-50, -3.4] },
    arm: { upper: [124, 46], fore: [122, 40] },
    otherArm: { on: 'floor', hand: [22, -34], fold: 1, upperLength: 14, foreLength: 12 },
    rests: 'arm',
    view: { width: 180, centre: 6 },
    gear: [
      () => ({
        back: [frame('M14 -1V-16M-30 -1V-40M-38 -1H24'), pad(point(22, -16), point(-34, -56), 5)],
      }),
      ({ hand }) => ({ front: [dumbbellEnd(hand)] }),
    ],
  }),
}
