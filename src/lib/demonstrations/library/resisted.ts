import { blend, point, shift, step, type Point } from '../body'
import type { Demonstration } from '../draw'
import { band, block, chain, frame, handle, longBar, post, rope, sled } from '../gear'
import { side, wide, type Gear, type SideLift } from '../pose'
import { STANDING, backBar, bar, inBothHands } from '../setups'
import { bentRow } from './pulls'
import {
  CARRIED,
  FLOOR_PULL,
  POSTERIOR,
  TO_BOX,
  boxBehind,
  calfRaise,
  hinge,
  squat,
  wideSquat,
} from './legs'
import { benchPress, overheadPress } from './presses'
import { STAND, lateral } from './raises'
import { frontCurl } from './curls'
import { lying, overhead } from './triceps'

/** Extra resistance that grows as the weight goes up, or help that fades as it does. */
const ends = ({ hand, farHand }: { hand: Point; farHand: Point }) => blend(hand, farHand, 0.5)
const fromBack =
  (to: Point, link = band): Gear =>
  (body) => ({ front: [link(to, backBar(body))] })
const fromHand =
  (to: Point, link = band): Gear =>
  ({ hand }) => ({ front: [link(to, hand)] })
/** A chain hangs straight down and piles up on the floor. */
const hangingChain: Gear = ({ hand }) => ({ front: [chain(hand, point(hand.x, -1))] })
const chainsOnBack: Gear = (body) => {
  const at = backBar(body)
  return { front: [chain(at, point(at.x, -1))] }
}
const overheadBeam =
  (x: number): Gear =>
  () => ({
    back: [frame(`M${x - 30} -1V-120H${x + 12}M${x - 40} -1H${x - 20}`)],
  })

/** A wide-stance pull from the floor, from the front. */
export const sumo = (gear: Gear[] = [], width = 180) =>
  wide({
    works: ['HAMSTRINGS', 'GLUTES', 'ADDUCTORS'],
    hip: [0, [-30.5, -50.6]],
    depth: [0.7, 1],
    leg: {
      knee: [
        [21, 14],
        [-26.6, -27],
      ],
      ankle: [21, -4],
    },
    arm: {
      hand: [
        [7, 9.6],
        [-13.5, -41.6],
      ],
      fold: -1,
    },
    head: [0, [-8, -10.5]],
    order: 'legs in front',
    view: { width },
    gear: [...gear, ({ hand }) => ({ front: [longBar(point(0, hand.y), 46, 0, 12.8)] })],
  })
const beside =
  (y: number, link: typeof band): Gear =>
  ({ hand }) => ({
    back: [-36, 36].map((x) => link(point(x, y), point(x, hand.y))),
  })

const DEADLIFT = { ...FLOOR_PULL, works: ['HAMSTRINGS', 'GLUTES', 'LOWER_BACK'] } as const
const deadlift = (gear: Gear[], extra: Partial<SideLift> = {}) =>
  hinge(DEADLIFT, [...gear, bar()], extra)

const atShoulders = {
  arm: { on: 'shoulder', hand: [8, -3], upperLength: 13 },
  over: 3,
} as const

/** The band runs up the back of a wide squat to the top of the rack. */
const reverseBandSquat = (gear: Gear[] = []) =>
  wideSquat(20, {
    gear: [
      ...gear,
      () => ({ back: [frame('M-44 -1V-122H44V-1')] }),
      ({ hand }) => ({
        back: [
          ...[-38, 38].map((x) => band(point(x, -120), point(x, hand.y))),
          longBar(point(0, hand.y), 46),
        ],
      }),
    ],
    view: { width: 210 },
  })

export const RESISTED: Record<string, Demonstration> = {
  'squat-with-bands': squat('back', { gear: [fromBack(point(4, -2))] }),
  'squat-with-chains': squat('back', { gear: [chainsOnBack] }),
  'box-squat-with-bands': squat('back', {
    ...TO_BOX,
    gear: [boxBehind(20), fromBack(point(4, -2))],
  }),
  'box-squat-with-chains': squat('back', { ...TO_BOX, gear: [boxBehind(20), chainsOnBack] }),
  'reverse-band-box-squat': reverseBandSquat([() => ({ back: [block(-13, 13, 17)] })]),
  'reverse-band-power-squat': reverseBandSquat(),
  'squats-with-bands': squat('none', {
    ...atShoulders,
    shin: 30,
    thigh: 88,
    gear: [fromHand(point(5, -1)), inBothHands(handle)],
  }),

  'deadlift-with-bands': deadlift([fromHand(point(5, -1))]),
  'deadlift-with-chains': deadlift([hangingChain]),
  'reverse-band-deadlift': deadlift([overheadBeam(6), fromHand(point(6, -119))], {
    view: { width: 210, centre: 4 },
  }),
  'rack-pull-with-bands': hinge(
    { shin: 8, thigh: 42, lean: 46, works: ['LOWER_BACK', 'GLUTES', 'HAMSTRINGS'] },
    [() => ({ back: [frame('M-4 -24H22M14 -1V-24')] }), fromHand(point(5, -1)), bar(11)],
  ),
  'sumo-deadlift-with-bands': sumo([beside(-1, band)]),
  'sumo-deadlift-with-chains': sumo([beside(-1, chain)]),
  'reverse-band-sumo-deadlift': sumo(
    [() => ({ back: [frame('M-44 -1V-122H44V-1')] }), beside(-120, band)],
    210,
  ),
  'band-good-morning': side({
    works: POSTERIOR,
    legs: { stand: [0, -4], shin: [2, 3], thigh: [-36, -4] },
    lean: [74, 3],
    arm: { on: 'trunk', hand: [23, 9], fold: 1, upperLength: 15, foreLength: 14 },
    view: { width: 190 },
    gear: [
      ({ shoulder, lean }) => {
        const neck = step(shoulder, lean, 4)
        return { far: [band(point(4, -1), neck)], front: [band(point(7, -1), shift(neck, 1, 1))] }
      },
    ],
  }),
  'band-good-morning-pull-through': side({
    works: POSTERIOR,
    legs: { stand: [0, -4], shin: [6, 2], thigh: [-46, -2] },
    lean: [72, 1],
    arm: { on: 'trunk', hand: [35, 5], fold: -1, upperLength: 14, foreLength: 13 },
    view: { width: 200, centre: -18 },
    gear: [
      ({ shoulder, lean }) => ({
        back: [post(-76, -54)],
        front: [band(point(-76, -50), step(shoulder, lean, 4))],
      }),
    ],
  }),

  'bench-press-with-bands': benchPress('flat', {
    low: [20, 9],
    gear: [fromHand(point(-12, -2)), inBothHands(handle)],
  }),
  'chain-press': benchPress('flat', { low: [20, 9], gear: [hangingChain, inBothHands(handle)] }),
  'bench-press-with-chains': benchPress('flat', {
    low: [18, 9],
    works: ['TRICEPS', 'CHEST'],
    gear: [hangingChain, bar()],
  }),
  'reverse-band-bench-press': benchPress('flat', {
    low: [18, 9],
    works: ['TRICEPS', 'CHEST'],
    gear: [overheadBeam(4), fromHand(point(8, -119)), bar()],
    view: { width: 205, centre: 6 },
  }),
  'chain-handle-extension': lying('flat', [hangingChain, inBothHands(handle)]),
  'band-skull-crusher': lying('flat', [
    () => ({ back: [post(-36, -8)] }),
    fromHand(point(-36, -8)),
    inBothHands(handle),
  ]),
  'speed-band-overhead-triceps': overhead(
    STANDING,
    [() => ({ back: [post(-16, -8)] }), fromHand(point(-16, -8)), inBothHands(handle)],
    { view: { width: 230 } },
  ),
  'sled-overhead-triceps-extension': overhead(
    { hip: [0, -51], ankle: [14, -4] },
    [() => ({ back: [sled(-76, -1)] }), fromHand(point(-76, -4), rope), inBothHands(handle)],
    { farLeg: { ankle: [-18, -7], foot: 24 }, lean: 8, view: { width: 240, centre: -22 } },
  ),

  'sled-row': bentRow(
    [0, 0],
    [() => ({ back: [sled(86, 1)] }), fromHand(point(86, -4), rope), inBothHands(handle)],
    {
      legs: { stand: [0, -4], shin: 24, thigh: -52 },
      lean: 4,
      arm: {
        on: 'shoulder',
        hand: [
          [32, 3],
          [13, 21],
        ],
      },
      view: { width: 220, centre: 40 },
    },
  ),

  'calf-raises-with-bands': calfRaise(
    { ...CARRIED.front.arm, hand: [31, 8] },
    [fromHand(point(8, -1)), inBothHands(handle)],
    {},
    3.9,
  ),
  'close-grip-ez-bar-curl-with-band': frontCurl(5, -1.5, [
    ({ hand, farHand }) => ({
      far: [band(point(6, -2), hand), band(point(-6, -2), farHand)],
      front: [longBar(ends({ hand, farHand }), 28, 0, 8)],
    }),
  ]),
  'lateral-raise-with-bands': lateral({
    ...STAND,
    gear: [
      ({ hand, farHand }) => ({
        far: [band(point(7, -1), hand), band(point(-7, -1), farHand)],
        front: [handle(hand), handle(farHand)],
      }),
    ],
  }),
  'shoulder-press-with-bands': overheadPress(STANDING, [
    fromHand(point(5, -1)),
    inBothHands(handle),
  ]),
}
