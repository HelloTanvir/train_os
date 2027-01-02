import type { Muscle } from '@/lib/validation/domain'
import { LENGTH, point, shift } from '../body'
import { type Demonstration, LIFTING_FIRST, LOWERING_FIRST } from '../draw'
import { barbell, block, cable, dumbbell, dumbbellEnd, frame, handle, lever, pad } from '../gear'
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
import { PRESSES as OWN } from '../lifts/presses'
import { RAISES } from '../lifts/raises'
import {
  CHEST_DOWN,
  CHEST_DOWN_LEAN,
  DECLINE,
  FLAT,
  INCLINE,
  ON_BENCH,
  ON_DECLINE,
  ON_INCLINE,
  SEATED,
  STANDING,
  bar,
  benchEnd,
  cableFrom,
  cablesFrom,
  chair,
  chestPad,
  declineBench,
  dumbbells,
  flatBench,
  inBothHands,
  inclineBench,
  levered,
  oneDumbbell,
  stool,
} from '../setups'

type Extras = Partial<SideLift>
const CHEST = ['CHEST'] as const
const SHOULDERS = ['FRONT_DELT'] as const
const RESTING = { upper: 181, fore: 177 } as const

const BENCHES = {
  flat: { legs: ON_BENCH, lean: FLAT, support: flatBench, view: { width: 160, centre: 14 } },
  incline: {
    legs: ON_INCLINE,
    lean: INCLINE,
    support: inclineBench,
    view: { width: 170, centre: 6 },
  },
  decline: {
    legs: ON_DECLINE,
    lean: DECLINE,
    support: declineBench,
    view: { width: 170, centre: 8 },
  },
} as const

/** From over the shoulder down to a place on the trunk, and back up. */
export function benchPress(
  bench: keyof typeof BENCHES,
  {
    low,
    gear,
    works = CHEST,
    elbowsOut = true,
    ...extra
  }: {
    /** Where on the trunk the hand comes down to: how far up, and how far out. */
    low: readonly [along: number, front: number]
    gear: Gear[]
    works?: readonly Muscle[]
    elbowsOut?: boolean
  } & Extras,
) {
  const { legs, lean, support, view } = BENCHES[bench]
  const radians = (lean * Math.PI) / 180
  return side({
    works,
    tempo: LOWERING_FIRST,
    legs,
    lean,
    arm: {
      on: 'trunk',
      hand: [
        [LENGTH.torso + 35 * Math.cos(radians) - 1, low[0]],
        [-35 * Math.sin(radians), low[1]],
      ],
      upperLength: elbowsOut ? [LENGTH.upperArm, 14, 12] : LENGTH.upperArm,
    },
    view,
    gear: [support, ...gear],
    ...extra,
  })
}

/** The feet stay put and the body pivots on the toes as one line. */
export function pushUp({
  works = CHEST,
  hands = 0,
  feet = 0,
  gear = [],
  ...extra
}: {
  works?: readonly Muscle[]
  /** How high the hands and the feet are. */
  hands?: number
  feet?: number
  gear?: Gear[]
} & Extras = {}) {
  const ankle = point(-46, -7 - feet)
  const body = LENGTH.shin + LENGTH.thigh + LENGTH.torso
  /** The line from the ankles that puts the shoulders this far above the hands. */
  const lineAt = (reach: number) =>
    90 - (Math.asin((hands + reach - feet - 7) / body) * 180) / Math.PI
  const [top, bottom] = [lineAt(37), lineAt(13)]
  const line = [top, bottom]
  const x = ankle.x + body * Math.sin((top * Math.PI) / 180)
  return side({
    works,
    tempo: LOWERING_FIRST,
    legs: { stand: [ankle.x, ankle.y], shin: line, thigh: line },
    lean: line,
    foot: [top - 8, bottom - 8],
    nod: -8,
    arm: { hand: [x + 1, -hands - 2.5], upperLength: [LENGTH.upperArm, 16], fold: 1 },
    view: { width: 170, centre: 2 },
    gear,
    ...extra,
  })
}

const onBox =
  (from: number, to: number, height: number): Gear =>
  () => ({ back: [block(from, to, height)] })

/** The arms open and close like a hug, from past the lifter's head. */
export const fly = (extra: Partial<EndLift> & { gear: Gear[] }, height = -33) =>
  endOn({
    works: CHEST,
    tempo: LOWERING_FIRST,
    height,
    faceUp: true,
    legs: 'beside',
    arm: { upper: [-4, 92], fore: [-22, 62] },
    ...extra,
  })
export const highBenchEnd: Gear = () => ({
  back: [frame('M0 -1V-36M-14 -1H14')],
  far: [pad(point(-9, -38), point(9, -38), 5)],
})
export const flatDumbbells = inBothHands((hand) => dumbbellEnd(hand))

const FEET = { knee: [6.6, -28.8], ankle: [7.8, -4] } as const
export const FACING = { hip: [0, -54], leg: FEET } as const
export const SITTING = {
  hip: [0, -34],
  leg: { knee: [10, -30.4], ankle: [10.4, -5] },
  order: 'legs in front',
} as const

/**
 * The arms sweep from out at the sides to straight ahead, toward the viewer, so they look
 * shorter and shorter. `drop` is how far below the shoulder the hands end up.
 */
export const sweep = (from: number, to: number, startDrop = 0, endDrop = 0): WideLift['arm'] => {
  const turn = (p: number) => ((from + (to - from) * p) * Math.PI) / 180
  const drop = (p: number) => startDrop + (endDrop - startDrop) * p
  const elbowX = (p: number) => LENGTH.upperArm * Math.sin(turn(p)) * 0.98
  return {
    on: 'shoulder',
    elbow: [curve(elbowX), curve((p) => drop(p) * 0.5)],
    hand: [curve((p) => elbowX(p) + 16 * Math.sin(turn(p) - 0.42 - 0.2 * p)), curve(drop)],
  }
}

/** Overhead press. Elbows under the bar, then straight up. */
export const overheadPress = (legs: SideLift['legs'], gear: Gear[], extra: Extras = {}) =>
  side({
    works: SHOULDERS,
    legs,
    lean: 0,
    arm: {
      on: 'shoulder',
      hand: [
        [8, 3],
        [-5, -35],
      ],
      upperLength: [13, 14, LENGTH.upperArm],
    },
    view: { width: 'hip' in legs ? 190 : 230 },
    gear,
    ...extra,
  })
const AT_SHOULDER = { on: 'shoulder', hand: [8, -5], upperLength: 13 } as const

/** Seen from the front, where the elbows come out to the sides. */
export const frontPress = (extra: Partial<WideLift> & { gear: Gear[] }, seated = false) =>
  wide({
    works: SHOULDERS,
    ...(seated ? SITTING : FACING),
    arm: {
      on: 'shoulder',
      hand: [
        [11, 5],
        [-12, -34.6],
      ],
      fold: 1,
      upperLength: [15, 17, 18.6],
    },
    view: { width: seated ? 190 : 230 },
    ...extra,
  })
const front = inBothHands((hand) => dumbbell(hand))

/** A bar that passes over the head from the front of the shoulders to the back and returns. */
const overTheHead = (legs: SideLift['legs'], gear: Gear[], extra: Extras = {}) =>
  overheadPress(legs, gear, {
    arm: {
      on: 'shoulder',
      hand: [
        [8, 8, 2, -6, -7],
        [-5, -18, -24, -18, -6],
      ],
      upperLength: 13,
    },
    nod: [0, -4, 2, 8, 8],
    tempo: { out: 2, back: 2 },
    ...extra,
  })

const machinePress = (
  lean: number,
  from: readonly [number, number],
  to: readonly [number, number],
  pivot: readonly [number, number],
  post: string,
) =>
  side({
    works: CHEST,
    legs: SEATED,
    lean,
    arm: {
      on: 'shoulder',
      hand: [
        [from[0], to[0]],
        [from[1], to[1]],
      ],
      upperLength: [12, 18.6],
    },
    view: { width: 180, centre: 8 },
    gear: [chair(lean, 38), levered(point(pivot[0], pivot[1]), post)],
  })

export const PRESSES: Record<string, Demonstration> = {
  'barbell-bench-press-medium-grip': OWN['barbell-bench-press'],
  'wide-grip-barbell-bench-press': benchPress('flat', {
    low: [20, 9.6],
    gear: [rack(-30, 62), bar()],
    arm: {
      on: 'trunk',
      hand: [
        [27.5, 20],
        [30, 9.6],
      ],
      upperLength: [16, 11, 9],
    },
  }),
  'barbell-guillotine-bench-press': benchPress('flat', {
    low: [32, 9],
    gear: [rack(-30, 62), bar()],
  }),
  'neck-press': benchPress('flat', { low: [32, 9], gear: [rack(-30, 62), bar()] }),
  'dumbbell-bench-press-with-neutral-grip': benchPress('flat', {
    low: [21, 7],
    gear: [inBothHands((hand) => dumbbell(hand))],
    elbowsOut: false,
  }),
  'one-arm-dumbbell-bench-press': benchPress('flat', {
    low: [21, 7.4],
    gear: [oneDumbbell],
    farArm: { upper: 96, fore: 92 },
  }),
  'decline-barbell-bench-press': benchPress('decline', { low: [17, 9.6], gear: [bar()] }),
  'wide-grip-decline-barbell-bench-press': benchPress('decline', { low: [18, 9.6], gear: [bar()] }),
  'decline-dumbbell-bench-press': benchPress('decline', { low: [19, 7.4], gear: [dumbbells] }),
  'barbell-incline-bench-press-medium-grip': OWN['incline-barbell-press'],
  'hammer-grip-incline-db-bench-press': benchPress('incline', {
    low: [23, 7],
    gear: [inBothHands((hand) => dumbbell(hand))],
    elbowsOut: false,
  }),
  'incline-dumbbell-bench-with-palms-facing-in': benchPress('incline', {
    low: [23, 7],
    gear: [inBothHands((hand) => dumbbell(hand))],
    elbowsOut: false,
  }),
  'incline-cable-chest-press': benchPress('incline', {
    low: [24, 8],
    tempo: LIFTING_FIRST,
    gear: [cableFrom(-60, -10)],
    arm: {
      on: 'trunk',
      hand: [
        [24, 50],
        [8, 27],
      ],
      upperLength: [12, 18.6],
    },
    view: { width: 180, centre: -6 },
  }),
  'leverage-incline-chest-press': machinePress(
    -24,
    [9, 6],
    [22, -25],
    [-34, -84],
    'M-34 -1V-84M-44 -1H-22',
  ),
  'leverage-chest-press': machinePress(-8, [8, 8], [35, 2], [6, -104], 'M-28 -1V-104H6M-36 -1H-12'),
  'machine-bench-press': machinePress(-4, [8, 8], [35, 3], [44, -6], 'M44 -1V-6M30 -1H56'),
  'leverage-decline-chest-press': machinePress(
    -10,
    [8, 10],
    [29, 19],
    [2, -108],
    'M-28 -1V-108H2M-36 -1H-12',
  ),
  'cable-chest-press': side({
    works: CHEST,
    legs: SEATED,
    lean: -6,
    arm: {
      on: 'shoulder',
      hand: [
        [7, 35],
        [7, 2],
      ],
      upperLength: [12, 18.6],
    },
    view: { width: 190, centre: -8 },
    gear: [chair(-6, 30), cableFrom(-66, -50)],
  }),
  'standing-cable-chest-press': side({
    works: CHEST,
    legs: { hip: [-2, -52], ankle: [12, -4] },
    farLeg: { ankle: [-18, -6], foot: 20 },
    lean: 10,
    arm: {
      on: 'shoulder',
      hand: [
        [5, 35],
        [5, 2],
      ],
      upperLength: [12, 18.6],
    },
    view: { width: 200, centre: -10 },
    gear: [cableFrom(-70, -76)],
  }),

  pushups: pushUp(),
  'pushups-close-and-wide-hand-positions': pushUp(),
  'incline-push-up': pushUp({ hands: 24, gear: [onBox(18, 46, 24)] }),
  'incline-push-up-medium': pushUp({ hands: 38, gear: [barInRack(38)] }),
  'incline-push-up-reverse-grip': pushUp({ hands: 38, gear: [barInRack(38)] }),
  'incline-push-up-wide': pushUp({ hands: 38, gear: [barInRack(38)] }),

  'dumbbell-flyes': fly({ gear: [benchEnd, flatDumbbells] }),
  'decline-dumbbell-flyes': fly({ gear: [benchEnd, flatDumbbells] }, -30),
  'incline-dumbbell-flyes': fly({ gear: [highBenchEnd, flatDumbbells] }, -47),
  'one-arm-flat-bench-dumbbell-flye': fly({
    gear: [benchEnd, ({ hand }) => ({ front: [dumbbellEnd(hand)] })],
    otherArm: { upper: 150, fore: 205 },
  }),
  'flat-bench-cable-flyes': fly({
    gear: [benchEnd, cablesFrom(74, -9)],
    tempo: LIFTING_FIRST,
    arm: { upper: [92, -4], fore: [62, -22] },
    view: { width: 190 },
  }),
  'incline-cable-flye': fly(
    {
      gear: [highBenchEnd, cablesFrom(74, -9)],
      tempo: LIFTING_FIRST,
      arm: { upper: [92, -4], fore: [62, -22] },
      view: { width: 190 },
    },
    -47,
  ),
  // Hands on rolling bars that slide apart.
  'bodyweight-flyes': endOn({
    works: CHEST,
    tempo: LOWERING_FIRST,
    height: [-42, -24],
    faceUp: false,
    legs: 'hidden',
    arm: { hand: [[11, 34], -9.6], fold: -1 },
    gear: [inBothHands((hand) => barbell(hand, 9))],
  }),
  butterfly: wide({
    works: CHEST,
    ...SITTING,
    arm: sweep(88, 6, 1, 2),
    view: { width: 150 },
    gear: [
      ({ hand, farHand }) => ({
        back: [
          frame('M0 -1V-92M-16 -1H16'),
          pad(point(0, -38), point(0, -76), 16),
          pad(point(-10, -26.4), point(10, -26.4)),
        ],
        mid: [
          lever(point(-4, -90), shift(farHand, 0, -3)),
          lever(point(4, -90), shift(hand, 0, -3)),
        ],
        front: [handle(farHand), handle(hand)],
      }),
    ],
  }),
  'cable-crossover': wide({
    works: CHEST,
    ...FACING,
    arm: sweep(88, 4, 2, 21),
    view: { width: 200 },
    gear: [cablesFrom(76, -102)],
  }),
  'low-cable-crossover': RAISES['low-to-high-cable-fly'],
  'single-arm-cable-crossover': wide({
    works: CHEST,
    ...FACING,
    arm: sweep(88, -6, 2, 20),
    otherArm: { on: 'shoulder', hand: [-3, 27], fold: -1 },
    rests: 'arm',
    view: { width: 190, centre: 16 },
    gear: [
      ({ hand }) => ({
        back: [frame('M76 -1V-104M66 -1H86')],
        front: [cable(point(76, -102), hand), handle(hand)],
      }),
    ],
  }),

  'barbell-shoulder-press': overheadPress(SEATED, [chair(0), bar()]),
  'seated-barbell-military-press': overheadPress(SEATED, [stool, bar()]),
  'standing-military-press': OWN['barbell-overhead-press'],
  'dumbbell-shoulder-press': OWN['seated-dumbbell-shoulder-press'],
  'seated-dumbbell-press': frontPress({ gear: [front] }, true),
  'standing-dumbbell-press': frontPress({ gear: [front] }),
  'standing-palms-in-dumbbell-press': overheadPress(STANDING, [
    inBothHands((hand) => dumbbell(hand)),
  ]),
  'standing-palm-in-one-arm-dumbbell-press': overheadPress(
    STANDING,
    [({ hand }) => ({ front: [dumbbell(hand)] })],
    { farArm: { ...RESTING } },
  ),
  'dumbbell-one-arm-shoulder-press': frontPress({
    gear: [({ hand }) => ({ front: [dumbbell(hand)] })],
    otherArm: { upper: 168, fore: 176 },
    rests: 'arm',
  }),
  'standing-alternating-dumbbell-press': frontPress({
    gear: [front],
    otherArm: { on: 'shoulder', hand: [11, -12], fold: 1, upperLength: 15 },
  }),
  'see-saw-press-alternating-side-press': frontPress({
    gear: [front],
    lean: [6, -6],
    otherArm: {
      on: 'shoulder',
      hand: [
        [5, 11],
        [-34.6, -12],
      ],
      fold: 1,
      upperLength: [18.6, 17, 15],
    },
  }),
  // The palms start facing the lifter, in front of the chest, and turn out on the way up.
  'arnold-dumbbell-press': overheadPress(SEATED, [chair(-3), dumbbells], {
    arm: {
      on: 'shoulder',
      hand: [
        [15, 11, 3],
        [-4, -16, -35],
      ],
      upperLength: [18.6, 14, 18.6],
    },
  }),
  'standing-barbell-press-behind-neck': overheadPress(STANDING, [bar()], {
    arm: {
      on: 'shoulder',
      hand: [
        [-7, -1],
        [-7, -35],
      ],
      upperLength: [13, 18.6],
    },
    nod: 8,
  }),
  'bradford-rocky-presses': overTheHead(SEATED, [stool, bar()], { view: { width: 190 } }),
  'standing-bradford-press': overTheHead(STANDING, [bar()]),
  'leverage-shoulder-press': OWN['machine-shoulder-press'],
  'machine-shoulder-military-press': OWN['machine-shoulder-press'],
  'cable-shoulder-press': overheadPress(STANDING, [cableFrom(-44, -10)]),
  'seated-cable-shoulder-press': overheadPress(SEATED, [chair(0), cableFrom(-50, -10)]),
  'alternating-cable-shoulder-press': overheadPress(STANDING, [cableFrom(-44, -10)], {
    farArm: AT_SHOULDER,
  }),
  // Chest down on an incline, the bar going from the chest to straight out past the head.
  'anti-gravity-press': side({
    works: SHOULDERS,
    legs: CHEST_DOWN,
    foot: 30,
    lean: CHEST_DOWN_LEAN,
    arm: {
      on: 'shoulder',
      hand: [
        [6, 29],
        [13, -19],
      ],
      upperLength: [15, 18.6],
    },
    view: { width: 190, centre: 6 },
    gear: [chestPad(), bar(9)],
  }),
  // Elbows up to shoulder height, forearms round until they point up, then press.
  'cuban-press': wide({
    works: SHOULDERS,
    ...FACING,
    arm: {
      on: 'shoulder',
      elbow: [
        [3, 18, 18.4, 18.4, 12, 5],
        [18.2, 2, 0, 0, -12, -17.8],
      ],
      hand: [
        [4, 18, 18.5, 18.6, 13, 6],
        [35, 18, 6, -16.6, -28, -34.6],
      ],
    },
    tempo: { out: 2.6, back: 2.2 },
    view: { width: 230 },
    gear: [front],
  }),
}

function rack(x: number, height: number): Gear {
  return () => ({ back: [frame(`M${x} -1V${-height - 8}M${x} ${-height}h5`)] })
}
function barInRack(height: number): Gear {
  return ({ hand }) => ({
    back: [frame(`M${hand.x + 5} -1V-100M${hand.x - 6} -1H${hand.x + 16}`)],
    front: [barbell(point(hand.x, -height), 2.6)],
  })
}
