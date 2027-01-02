import { LENGTH, point, shift } from '../body'
import { type Demonstration, LOWERING_FIRST } from '../draw'
import {
  ball,
  barbell,
  frame,
  handle,
  kettlebell,
  lever,
  pad,
  plate,
  rope,
  sled,
  solid,
} from '../gear'
import { side, track, type Gear, type SideLift, type Track } from '../pose'
import { barOnBack, handsOnBackBar, inBothHands, mat, rails } from '../setups'
import { crunch } from './abs'
import { lunge, splitSquat } from './legs'
import { pushUp } from './presses'
import { pullUp } from './pulls'
import { benchDip, dip } from './triceps'

type Extras = Partial<SideLift>
const BACK = ['BACK'] as const

/** Straps or rings hanging from a beam over the hands. */
const hungFrom =
  (x: number, top: number): Gear =>
  ({ hand, farHand }) => ({
    back: [frame(`M${x - 34} -1V${top}H${x + 30}V-1`)],
    far: [rope(point(x + 2, top), farHand)],
    mid: [rope(point(x, top), hand)],
    front: [handle(hand)],
  })

/** Leaning back under a bar with straight hips, the heels staying put. */
const rowUnder = (
  line: readonly [number, number],
  hand: SideLift['arm'],
  gear: Gear[],
  extra: Extras = {},
) =>
  side({
    works: BACK,
    legs: { stand: [44, -5], shin: line, thigh: line },
    foot: [line[0] + 8, line[1] + 8],
    lean: line,
    nod: 8,
    arm: hand,
    view: { width: 190, centre: 6 },
    gear,
    ...extra,
  })

const ON_HIPS = { on: 'trunk', hand: [5, 2], fold: 1, upperLength: 15, foreLength: 14 } as const
const AT_CHEST = { on: 'trunk', hand: [22, 12], fold: 1, upperLength: 14, foreLength: 14 } as const

/** Down, then off the floor with straight legs. Landing is the same way back. */
export const jump = (height: number, arm: SideLift['arm'], gear: Gear[] = [], extra: Extras = {}) =>
  side({
    works: ['QUADS', 'GLUTES'],
    legs: {
      hip: [
        [0, -9, -12, -3, 0],
        [-53.6, -41, -36, -55.4, -54 - height],
      ],
      ankle: [
        [0, 0, 0, 0, -1],
        [-4, -4, -4, -6.6, -6 - height],
      ],
    },
    foot: [0, 0, 0, 34, 42],
    lean: [2, 26, 34, 6, 0],
    arm,
    tempo: { out: 1.5, back: 1.1 },
    view: { width: 210 },
    gear,
    ...extra,
  })

/** Lunging, then a jump that swaps the legs over in the air. */
export const switchLunge = (arm: SideLift['arm'], gear: Gear[] = [], extra: Extras = {}) =>
  side({
    works: ['QUADS', 'GLUTES'],
    legs: {
      hip: [-4, [-30, -52, -64, -52, -30]],
      ankle: [
        [20, 12, -4, -20, -28],
        [-4, -6, -17, -12, -9],
      ],
    },
    foot: [0, 20, 34, 44, 50],
    farLeg: {
      ankle: [
        [-28, -20, -4, 12, 20],
        [-9, -12, -17, -6, -5],
      ],
      foot: [50, 44, 34, 20, 0],
    },
    lean: 3,
    arm,
    tempo: { out: 1.2, back: 1.2 },
    view: { width: 200 },
    gear,
    ...extra,
  })

/** Held by a hand on each end, its head leading. */
const hammerTurn = (p: number) => track([-50, 10, 75, 118], p)
const tyre: Gear = () => ({
  back: [solid('M40 -1C36 -4 36 -13 40 -16H84C88 -13 88 -4 84 -1Z')],
})

export const CALISTHENICS: Record<string, Demonstration> = {
  'dips-chest-version': dip([20, 32], { works: ['CHEST', 'TRICEPS'] }),
  'parallel-bar-dip': dip([5, 11]),
  'ring-dips': dip([4, 10], {
    gear: [
      ({ hand, farHand }) => ({
        back: [frame('M-44 -1V-138H44V-1')],
        far: [rope(point(5, -138), farHand)],
        front: [rope(point(3, -138), hand), handle(hand)],
      }),
    ],
    view: { width: 236 },
  }),
  'weighted-bench-dip': benchDip([
    ({ hip, knee }) => ({
      front: [plate(point((hip.x + knee.x) / 2 + 2, (hip.y + knee.y) / 2 - 9), 7)],
    }),
  ]),

  'inverted-row': rowUnder([-70, -51], { hand: [-9, -58] }, [
    () => ({ back: [frame('M-9 -1V-84M-20 -1H2')], front: [barbell(point(-9, -58), 3)] }),
  ]),
  'inverted-row-with-straps': rowUnder(
    [-70, -49],
    {
      hand: [
        [-10, -7],
        [-59, -58],
      ],
    },
    [hungFrom(-8, -112)],
  ),
  'suspended-row': rowUnder(
    [-46, -24],
    {
      hand: [
        [8, 18],
        [-78, -72],
      ],
    },
    [hungFrom(14, -138)],
    { view: { width: 236, centre: 10 } },
  ),
  // Hanging tucked, with the knees up by the bar.
  'bodyweight-mid-row': side({
    works: BACK,
    legs: {
      shoulder: [
        [-6, -12],
        [-73.4, -94],
      ],
      thigh: -28,
      shin: 104,
    },
    lean: -106,
    nod: 10,
    arm: { hand: [0, -108] },
    view: { width: 220, centre: 4 },
    gear: [() => ({ back: [frame('M-46 -1V-108H46V-1')], front: [handle(point(0, -108))] })],
  }),
  'rocky-pull-ups-pulldowns': pullUp(24),
  'gorilla-chin-crunch': side({
    works: ['ABS', 'BACK'],
    legs: {
      shoulder: [
        [0, -8],
        [-97, -117],
      ],
      thigh: [178, 44],
      shin: [268, 150],
    },
    lean: [0, -20],
    ribs: [0, 4],
    nod: -6,
    arm: { hand: [3, -132], fold: 1 },
    view: { width: 236 },
    gear: [({ hand }) => ({ back: [frame('M-46 -1V-134H46V-1')], front: [handle(hand)] })],
  }),
  'knee-hip-raise-on-parallel-bars': side({
    works: ['ABS'],
    legs: {
      hip: [
        [-3, 1],
        [-62, -61],
      ],
      thigh: [178, 74],
      shin: [184, 172],
    },
    lean: [0, -6],
    ribs: [0, 2],
    arm: { upper: 180, fore: 92 },
    view: { width: 190, centre: 2 },
    gear: [
      ({ elbow, hand }) => ({
        back: [
          frame('M-22 -1V-98M-34 -1H26M20 -1V-10'),
          pad(point(-12, -60), point(-12, -94)),
          lever(point(-22, elbow.y + 5), point(hand.x + 2, elbow.y + 5)),
        ],
        mid: [pad(point(-4, 5), point(12, 5), 4, point(elbow.x, elbow.y))],
        front: [handle(hand)],
      }),
    ],
  }),

  'crunch-legs-on-exercise-ball': crunch({
    legs: { hip: [14, -6], ankle: [47, -34] },
    gear: [mat(-32, 24), () => ({ back: [ball(point(46, -15.4), 14.6)] })],
    view: { width: 160, centre: 10 },
  }),
  'exercise-ball-crunch': crunch({
    legs: { hip: [14, -31], ankle: [42, -4] },
    lean: [-100, -94],
    ribs: [-112, -62],
    gear: [() => ({ back: [ball(point(2, -14.4), 13.6)] })],
    view: { width: 160, centre: 8 },
  }),
  'weighted-crunches': crunch({
    legs: { hip: [14, -6], thigh: 10, shin: 94 },
    arm: { on: 'trunk', hand: [25, 12], upperLength: 13, foreLength: 14 },
    gear: [mat(-32, 24), ({ hand }) => ({ front: [plate(hand, 7)] })],
  }),
  // The feet hang in straps and the knees come in under the chest.
  'suspended-reverse-crunch': side({
    works: ['ABS'],
    legs: {
      shoulder: [22, -38],
      ankle: [
        [-54, 0],
        [-22, -24],
      ],
    },
    foot: [80, 40],
    lean: [80, 112],
    ribs: [80, 82],
    arm: { hand: [25, -2.6] },
    view: { width: 220, centre: -14 },
    gear: [
      ({ ankle }) => ({
        back: [frame('M-70 -1V-132H-10'), rope(point(-28, -132), shift(ankle, 0, 3))],
        front: [handle(shift(ankle, 0, 3))],
      }),
    ],
  }),
  // The hips stay up while the heels roll the ball in.
  'ball-leg-curl': side({
    works: ['HAMSTRINGS', 'GLUTES'],
    legs: {
      shoulder: [-34, -6.4],
      ankle: [
        [41, 20],
        [-31.4, -31.4],
      ],
    },
    foot: -80,
    lean: [-112, -126],
    look: 14,
    nod: 12,
    arm: { upper: 96, fore: 92 },
    view: { width: 170, centre: 2 },
    gear: [mat(-50, -4), ({ ankle }) => ({ back: [ball(shift(ankle, 1, 17), 13.4)] })],
  }),

  'split-squats': splitSquat(AT_CHEST, [], {
    works: ['HAMSTRINGS', 'GLUTES', 'QUADS'],
    legs: { hip: [-4, [-47, -30]], ankle: [20, -4] },
  }),
  'bodyweight-walking-lunge': lunge('forward', ON_HIPS, []),
  'suspended-split-squat': splitSquat(
    ON_HIPS,
    [
      ({ farAnkle }) => ({
        back: [frame('M-74 -1V-132H-22'), rope(point(-34, -132), shift(farAnkle, 0, 3))],
        far: [handle(shift(farAnkle, 0, 3))],
      }),
    ],
    {
      legs: {
        hip: [
          [0, -8],
          [-52, -30],
        ],
        ankle: [8, -4],
      },
      farLeg: {
        ankle: [
          [-26, -38],
          [-24, -24],
        ],
        foot: 80,
      },
      lean: [3, 16],
      view: { width: 220, centre: -14 },
    },
  ),
  'lunge-sprint': switchLunge(handsOnBackBar, [rails(-8), barOnBack], { view: { width: 210 } }),
  'freehand-jump-squat': jump(18, {
    on: 'trunk',
    hand: [26, 9],
    fold: 1,
    upperLength: 14,
    foreLength: 14,
  }),
  'weighted-jump-squat': jump(14, handsOnBackBar, [barOnBack]),
  'kneeling-jump-squat': side({
    works: ['GLUTES', 'QUADS'],
    legs: {
      hip: [
        [-16, -4, 3, -4, -15, -4],
        [-15, -24, -29, -44, -28, -52],
      ],
      ankle: [
        [-20, -20, -20, -10, -1, 0],
        [-3.4, -3.4, -3.4, -12, -4, -4],
      ],
    },
    foot: [66, 66, 66, 30, 0, 0],
    lean: [34, 16, 6, 22, 36, 4],
    arm: handsOnBackBar,
    tempo: { out: 2.2, back: 1.8 },
    view: { width: 200 },
    gear: [barOnBack],
  }),

  'push-ups-close-triceps-position': pushUp({ works: ['TRICEPS', 'CHEST'] }),
  // From the forearms up onto the hands, the body staying one straight line.
  'body-up': plank([20, 36], {
    works: ['TRICEPS', 'ABS'],
    arm: { hand: [39, -2.6] },
  }),
  'body-tricep-press': side({
    works: ['TRICEPS'],
    tempo: LOWERING_FIRST,
    legs: { stand: [-44, -7], shin: [42, 60], thigh: [42, 60] },
    foot: [34, 52],
    lean: [42, 60],
    arm: { hand: [36, -46], fold: 1 },
    view: { width: 190 },
    gear: [() => ({ back: [frame('M42 -1V-96M30 -1H54')], front: [barbell(point(36, -46), 3)] })],
  }),
  // One bell stays on the floor to lean on while the other comes up to the ribs.
  'alternating-renegade-row': plank([49, 49], {
    works: ['BACK', 'ABS'],
    arm: {
      hand: [
        [24, 24, 14],
        [-15, -15, -40],
      ],
    },
    farArm: {
      hand: [
        [17, 27, 27],
        [-41, -16, -16],
      ],
    },
    tempo: { out: 2, back: 2 },
    gear: [inBothHands((hand) => kettlebell(hand))],
  }),

  'supine-chest-throw': side({
    works: ['TRICEPS', 'CHEST'],
    legs: { hip: [14, -6], ankle: [44, -4] },
    lean: -90,
    arm: {
      hand: [
        [-4, -12, -13, -13],
        [-22, -41, -41.4, -41.4],
      ],
      upperLength: [13, 18.6, 18.6],
    },
    tempo: { out: 1, back: 1.2 },
    view: { width: 180, centre: 4 },
    gear: [
      mat(-32, 24),
      ({ p }) => ({
        front: [ball(point(track([-4, -12, -13, -13], p), track([-29, -48, -66, -84], p)), 7)],
      }),
    ],
  }),
  'catch-and-overhead-throw': side({
    works: ['BACK', 'ABS'],
    legs: { hip: [0, -51], ankle: [14, -4] },
    farLeg: { ankle: [-18, -7], foot: 24 },
    lean: [-8, 4, 14, 16],
    arm: {
      on: 'shoulder',
      hand: [
        [-6, 14, 30, 31],
        [-22, -31, -14, -8],
      ],
    },
    tempo: { out: 1.1, back: 1.3 },
    view: { width: 230, centre: 28 },
    gear: [
      ({ hand, p }) => {
        const flown = Math.max(0, p - 0.62) / 0.38
        return { mid: [ball(shift(hand, track([-4, 2, 5], p) + 52 * flown, -4 + 4 * flown), 7)] }
      },
    ],
  }),
  'sledgehammer-swings': side({
    works: ['ABS', 'BACK'],
    legs: { stand: [0, -4], shin: [3, 6, 20], thigh: [-3, -12, -44] },
    lean: [-6, 14, 46],
    arm: {
      on: 'shoulder',
      hand: [
        [4, 20, 31, 24],
        [-32, -26, -4, 22],
      ],
    },
    tempo: { out: 0.9, back: 1.8 },
    view: { width: 240, centre: 20 },
    gear: [
      tyre,
      ({ hand, p }) => ({
        front: [solid('M-1 5V-28H1V5ZM-6.5 -35H6.5V-28H-6.5Z', hand, hammerTurn(p))],
      }),
    ],
  }),
  // A step at a time, pausing to press the handles forward.
  'forward-drag-with-press': side({
    works: ['CHEST', 'TRICEPS'],
    legs: { hip: [0, -49], ankle: [18, -4] },
    farLeg: { ankle: [-18, -7.4], foot: 28 },
    lean: [18, 22],
    arm: {
      on: 'shoulder',
      hand: [
        [7, 34],
        [7, 2],
      ],
      upperLength: [12, 18.6],
    },
    view: { width: 230, centre: -22 },
    gear: [
      ({ hand, farHand }) => ({
        back: [sled(-82, -1)],
        far: [rope(point(-82, -5), farHand)],
        front: [rope(point(-82, -5), hand), handle(hand)],
      }),
    ],
  }),
}

/** Straight from the heels to the shoulders, which are this far up. */
export function plank(height: Track, extra: Extras & Pick<SideLift, 'arm'>) {
  const ankle = point(-46, -7)
  const body = LENGTH.shin + LENGTH.thigh + LENGTH.torso
  const at = (p: number) => 90 - (Math.asin((track(height, p) - 7) / body) * 180) / Math.PI
  const line = [at(0), at(0.5), at(1)]
  return side({
    works: ['ABS'],
    legs: { stand: [ankle.x, ankle.y], shin: line, thigh: line },
    lean: line,
    foot: line.map((angle) => angle - 8),
    nod: -8,
    view: { width: 180, centre: 2 },
    ...extra,
  })
}
