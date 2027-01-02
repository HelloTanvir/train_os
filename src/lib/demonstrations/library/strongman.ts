import { point, shift, step } from '../body'
import type { Demonstration } from '../draw'
import { ball, barbell, block, handle, lever, plate, rope, sled, solid } from '../gear'
import { WALK, bounce, foot, passing, swings } from '../gait'
import { side, track, wide, type Gear, type SideLift } from '../pose'
import { backBar, handsOnBackBar, inHand } from '../setups'
import { LEGS } from './legs'
import { LOCKED, STRAIGHT, through, type Stage } from './olympic'
import { FACING, sweep } from './presses'

type Extras = Partial<SideLift>
const PICKING_UP = ['LOWER_BACK', 'GLUTES', 'HAMSTRINGS', 'QUADS'] as const

// Something heavy and round, held against the body: off the floor, onto the thighs, up the chest.
const HUGGED: Stage = { hip: [-16, -33], lean: 72, elbow: [2, 18], hand: [-2, 34.6] }
const LAPPED: Stage = { hip: [-15, -27], lean: 36, elbow: [-3, 16], hand: [9, 16] }
const ON_CHEST: Stage = { hip: [1, -52.6], lean: -10, elbow: [1, 17], hand: [16, 12] }
const HANDED_OVER: Stage = { hip: [4, -52], lean: 8, elbow: [8, 16], hand: [24, 17] }

const load = (weight: Gear, platform: Gear[] = [], extra: Extras = {}) =>
  through(
    PICKING_UP,
    platform.length > 0 ? [HUGGED, LAPPED, ON_CHEST, HANDED_OVER] : [HUGGED, LAPPED, ON_CHEST],
    [...platform, weight],
    { tempo: { out: 2.4, back: 2.2 }, view: { width: 200, centre: 10 }, ...extra },
  )
const platform: Gear = () => ({ back: [block(28, 64, 48)] })

/** A step with each foot, over and over, with the load held still. */
const carry = (arm: SideLift['arm'], gear: Gear[], extra: Extras = {}) =>
  side({
    works: LEGS,
    cycle: 1.2,
    legs: { hip: [0, bounce(-51, 0.6)], ...near },
    foot: near.foot,
    farLeg: foot(WALK, 0.5),
    lean: 3,
    arm,
    view: { width: 200 },
    gear: [passing(WALK), ...gear],
    ...extra,
  })
const near = foot(WALK)

/** Long handles with the weight at both ends. */
const carried =
  (far: boolean): Gear =>
  ({ hand, farHand }) => ({
    ...(far && {
      far: [
        lever(shift(farHand, -24, 1), shift(farHand, 24, 1)),
        plate(shift(farHand, -20, 4), 8),
        plate(shift(farHand, 20, 4), 8),
      ],
    }),
    front: [
      lever(shift(hand, -24, 1), shift(hand, 24, 1)),
      plate(shift(hand, -20, 4), 8),
      plate(shift(hand, 20, 4), 8),
    ],
  })

/** Driving a sled: the body one long slant, the legs doing the work. */
const drive = (cycle: number, lean: number, gear: Gear[], extra: Extras = {}) => {
  const stride = { at: -31, reach: 1.05, lift: 0.8 }
  const legs = foot(WALK, 0, stride)
  return side({
    works: LEGS,
    cycle,
    legs: { hip: [-16, bounce(-44, 0.6)], ...legs },
    foot: legs.foot,
    farLeg: foot(WALK, 0.5, stride),
    lean,
    nod: -lean / 3,
    arm: { hand: [39, -58], fold: 1 },
    view: { width: 220, centre: 10 },
    gear: [passing(WALK), ...gear],
    ...extra,
  })
}
const pushedSled: Gear = () => ({
  back: [solid('M36 -1H84V-6H62V-20H58V-6H44L42 -74H38L40 -6H36Z')],
})

const tyreTurn = (p: number) => track([0, 25, 50, 72, 92], p)
const edge = (angle: number, x = 46): readonly [number, number] => {
  const radians = (angle * Math.PI) / 180
  return [58 - x * Math.cos(radians), -2 - x * Math.sin(radians)]
}
const grips = [0, 25, 50, 72, 92].map((angle) => edge(angle))

export const STRONGMAN: Record<string, Demonstration> = {
  'atlas-stones': load(({ hand }) => ({ mid: [ball(shift(hand, 0, -3), 10)] }), [platform]),
  'atlas-stone-trainer': load(({ hand }) => ({
    mid: [barbell(shift(hand, 0, -3), 10), plate(shift(hand, 0, -3), 6)],
  })),
  'keg-load': load(
    ({ hand }) => ({
      mid: [
        solid(
          'M-8 -12Q0 -14 8 -12Q11 0 8 12Q0 14 -8 12Q-11 0 -8 -12ZM-9 -5H9M-9 5H9',
          shift(hand, 1, -7),
        ),
      ],
    }),
    [platform],
  ),
  'sandbag-load': load(
    ({ hand }) => ({
      mid: [
        solid(
          'M-12 -5Q-10 -9 0 -8Q10 -9 12 -4Q14 4 10 8Q0 10 -10 8Q-14 3 -12 -5Z',
          shift(hand, 1, -3),
        ),
      ],
    }),
    [platform],
  ),
  // Straight arms; the hips swing the weight up onto the next step.
  'power-stairs': through(
    ['HAMSTRINGS', 'GLUTES', 'QUADS', 'LOWER_BACK'],
    [
      { hip: [-15, -38], lean: 46, ...STRAIGHT },
      { hip: [-9, -46], lean: 28, elbow: [0, 18.6], hand: [1, 35.4] },
      { hip: [0, -53], lean: -8, elbow: [6, 17.4], hand: [13, 32.6] },
      { hip: [2, -53], lean: -8, elbow: [11, 15], hand: [24, 25.6] },
    ],
    [
      () => ({ back: [solid('M24 -1V-16H46V-32H68V-48H90V-1Z')] }),
      ({ hand }) => ({ front: [solid('M-1 0H1V6H8V18H-8V6H-1Z', hand)] }),
    ],
    { tempo: { out: 1.6, back: 1.6 }, view: { width: 210, centre: 20 } },
  ),
  'log-lift': through(
    ['FRONT_DELT', 'TRICEPS', 'QUADS', 'GLUTES'],
    [
      HUGGED,
      LAPPED,
      { hip: [-2, -51], lean: -8, elbow: [12, 10], hand: [11, -3] },
      { hip: [-5, -47.5], lean: -6, elbow: [12, 10], hand: [11, -3] },
      { hip: [0, -54], lean: -2, elbow: [14, -6], hand: [8, -20] },
      { hip: [0, -53.5], lean: 0, ...LOCKED },
    ],
    [inHand((hand) => barbell(hand, 8))],
    { tempo: { out: 3.2, back: 2.6 } },
  ),
  // Both hands bring it to one shoulder, and that arm alone takes it up.
  'circus-bell': through(
    ['FRONT_DELT', 'TRICEPS', 'QUADS', 'GLUTES'],
    [
      HUGGED,
      { hip: [-3, -51], lean: 8, elbow: [2, 16], hand: [14, 6] },
      { hip: [-1, -53], lean: -2, elbow: [12, 8], hand: [6, -5] },
      { hip: [-5, -47.5], lean: -2, elbow: [12, 8], hand: [6, -5] },
      { hip: [0, -54], lean: 0, elbow: [13, -7], hand: [6, -20] },
      { hip: [0, -53.5], lean: 0, ...LOCKED },
    ],
    [
      ({ hand }) => ({
        front: [solid('M-5 -1H5V-6Q12 -7 12 0Q12 7 5 6V1H-5V6Q-12 7 -12 0Q-12 -7 -5 -6Z', hand)],
      }),
    ],
    {
      farArm: {
        on: 'shoulder',
        elbow: [
          [2, -2, 7, 14, 17, 18],
          [18, 16, 17, 12, 7, 2],
        ],
        hand: [
          [-2, 12, 20, 30, 33, 35],
          [34.6, 10, 13, 8, 4, 1],
        ],
      },
      steps: 30,
      tempo: { out: 3.2, back: 2.6 },
    },
  ),
  // Chest against the rubber, lift, step in, and push it over.
  'tire-flip': side({
    works: ['QUADS', 'GLUTES', 'HAMSTRINGS', 'CHEST'],
    legs: {
      shoulder: [
        [3, 5, 12, 26, 37],
        [-31, -49, -64, -72, -74],
      ],
      ankle: [
        [-20, -18, -16, 8, 20],
        [-7, -7, -7, -8, -4],
      ],
    },
    foot: [24, 24, 34, 10, 0],
    farLeg: {
      ankle: [
        [-16, -14, -12, -10, 4],
        [-8, -8, -7, -7, -9],
      ],
      foot: [24, 24, 24, 34, 36],
    },
    lean: [76, 60, 40, 30, 30],
    nod: -14,
    arm: {
      hand: [grips.map(([x]) => x), grips.map(([, y]) => y)],
      fold: 1,
    },
    tempo: { out: 2.6, back: 2.4 },
    view: { width: 230, centre: 26 },
    gear: [
      ({ p }) => ({
        back: [
          solid(
            'M-3 0H-43Q-47 0 -47 -4V-12Q-47 -16 -43 -16H-3Q1 -16 1 -12V-4Q1 0 -3 0ZM-40 -2V-14M-30 -2V-14M-20 -2V-14M-10 -2V-14',
            point(58, -1),
            tyreTurn(p),
          ),
        ],
      }),
    ],
  }),

  'farmer-s-walk': carry({ upper: 181, fore: 179 }, [carried(true)], {
    works: ['FOREARMS', 'TRAPS', 'QUADS'],
  }),
  'rickshaw-carry': carry({ upper: 181, fore: 179 }, [carried(false)], {
    works: ['FOREARMS', 'TRAPS', 'QUADS'],
  }),
  'yoke-walk': carry(handsOnBackBar, [
    (body) => {
      const top = backBar(body)
      return {
        back: [
          lever(shift(top, -2, 0), shift(top, -2, 62)),
          lever(shift(top, -22, 64), shift(top, 18, 64)),
          plate(shift(top, -14, 56), 9),
          plate(shift(top, 10, 56), 9),
        ],
        front: [handle(top)],
      }
    },
  ]),
  // The bar lies in the bent elbows and the steps go round in a circle.
  'conan-s-wheel': carry(
    { upper: 158, fore: 40, foreLength: 15 },
    [({ elbow }) => ({ front: [barbell(shift(elbow, 3.4, -2.6), 4)] })],
    { lean: -3 },
  ),

  'sled-push': drive(1.1, 58, [pushedSled]),
  'prowler-sprint': drive(0.7, 62, [pushedSled], { works: ['HAMSTRINGS', 'GLUTES', 'QUADS'] }),
  'sled-drag-harness': drive(
    1.1,
    34,
    [
      ({ shoulder, hip }) => ({
        back: [sled(-88, -1)],
        far: [rope(point(-88, -5), point((shoulder.x + hip.x) / 2, (shoulder.y + hip.y) / 2))],
      }),
    ],
    {
      arm: { upper: swings(140, 220, 0.5), fore: swings(60, 150, 0.5) },
      farArm: { upper: swings(140, 220), fore: swings(60, 150) },
      view: { width: 240, centre: -34 },
    },
  ),
  'backward-drag': side({
    works: LEGS,
    cycle: 1.2,
    legs: { hip: [-12, bounce(-44, 0.6)], ...foot(WALK, 0, { at: -3, reach: 0.9, back: true }) },
    foot: foot(WALK, 0, { back: true }).foot,
    farLeg: foot(WALK, 0.5, { at: -3, reach: 0.9, back: true }),
    lean: -6,
    arm: { hand: [16.6, -58] },
    view: { width: 230, centre: 32 },
    gear: [
      passing(WALK, { back: true }),
      ({ hand }) => ({
        back: [sled(92, 1)],
        mid: [rope(point(92, -5), hand)],
        front: [handle(hand)],
      }),
    ],
  }),
  // On hands and feet, the opposite hand and foot moving together.
  'bear-crawl-sled-drags': side({
    works: LEGS,
    cycle: 1.2,
    legs: { hip: [-22, bounce(-42, 0.6)], ...foot(WALK, 0, { at: -27, reach: 0.8 }) },
    foot: 34,
    farLeg: { ...foot(WALK, 0.5, { at: -27, reach: 0.8 }), foot: 34 },
    lean: 102,
    nod: -28,
    arm: { hand: crawling(0.5), fold: 1 },
    farArm: { hand: crawling(0), fold: 1 },
    view: { width: 240, centre: -34 },
    gear: [
      passing(WALK),
      ({ hip }) => ({ back: [sled(-92, -1), rope(point(-92, -5), step(hip, 60, 2))] }),
    ],
  }),
  'sled-reverse-flye': wide({
    works: ['REAR_DELT', 'TRAPS'],
    ...FACING,
    arm: sweep(8, 92, 0, 0),
    view: { width: 190 },
    gear: [
      ({ hand, farHand }) => ({
        back: [solid('M-16 -1V-5H-3V-22H3V-5H16V-1Z')],
        far: [rope(point(0, -8), farHand), rope(point(0, -8), hand)],
        front: [handle(farHand), handle(hand)],
      }),
    ],
  }),
}

/** A hand's turn on the floor and forward. */
function crawling(late: number): readonly [number[], number[]] {
  const { ankle } = foot(WALK, late, { at: 8, reach: 0.72, lift: 0.7 })
  return [[...(ankle[0] as number[])], (ankle[1] as number[]).map((y) => y + 1.4)]
}
