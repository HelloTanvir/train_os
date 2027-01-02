import { point, shift } from '../body'
import { type Demonstration, LOWERING_FIRST } from '../draw'
import {
  ball,
  band,
  barbell,
  beam,
  cable,
  dumbbell,
  dumbbellEnd,
  frame,
  grip,
  handle,
  lever,
  pad,
  plate,
  pulley,
  rope,
  sled,
  solid,
} from '../gear'
import { WALK, foot, passing } from '../gait'
import { partner } from '../partner'
import { curve, side, wide, type Gear, type SideLift, type Track, type WideLift } from '../pose'
import {
  INCLINE,
  ON_INCLINE,
  STANDING,
  bar,
  cableFrom,
  dumbbells,
  inBothHands,
  inHand,
  inclineBench,
  mat,
  pulled,
} from '../setups'
import { thrown } from './core'
import { squat } from './legs'
import { FACING, SITTING, sweep } from './presses'
import { row } from './pulls'
import { lateral } from './raises'
import { uprightRow } from './shrugs'

type Extras = Partial<SideLift>
const FRONT = ['FRONT_DELT'] as const
const REAR = ['REAR_DELT', 'FRONT_DELT'] as const
const SHOULDERS = ['FRONT_DELT', 'SIDE_DELT'] as const
const RESTING = { upper: 181, fore: 177 } as const
const ON_HIP = { on: 'shoulder', hand: [1, 27], fold: -1, upperLength: 17, foreLength: 15 } as const

/** A straight arm coming up in front. */
const frontRaise = (to: number, gear: Gear[], extra: Extras = {}) => {
  const arms = [176, (176 + to) / 2, to]
  return side({
    works: FRONT,
    legs: STANDING,
    lean: [1, -2],
    arm: { upper: arms, fore: arms.map((angle) => angle - 4) },
    view: { width: to < 60 ? 230 : 200, centre: 8 },
    gear,
    ...extra,
  })
}

/** Lying back, straight arms up; only the shoulders leave the bench. */
const inclineShoulderRaise = (gear: Gear[]) =>
  side({
    works: FRONT,
    legs: ON_INCLINE,
    lean: INCLINE,
    retract: [1, -6.5],
    arm: { upper: 3, fore: 3 },
    tempo: { out: 1.4, back: 1.6 },
    view: { width: 190, centre: 0 },
    gear: [inclineBench, ...gear],
  })

/**
 * The elbow stays at the side while the forearm swings like a door. From the front it is shortest
 * when it points at the viewer.
 */
const rotation = (from: number, to: number, gear: Gear[], extra: Partial<WideLift> = {}) => {
  const turn = (p: number) => ((from + (to - from) * p) * Math.PI) / 180
  return wide({
    works: FRONT,
    ...FACING,
    arm: {
      on: 'shoulder',
      elbow: [1.4, 18],
      hand: [
        curve((p) => 1.4 + 16.6 * Math.sin(turn(p))),
        curve((p) => 18 + 2.4 * Math.cos(turn(p))),
      ],
    },
    otherArm: RESTING,
    rests: 'arm',
    view: { width: 190 },
    gear,
    ...extra,
  })
}
/** From this side, at elbow height. */
const sidePull =
  (x: number, line: typeof cable, y = -60): Gear =>
  ({ hand }) => ({
    back: [frame(`M${x} -1V-100M${x - 10} -1H${x + 10}`), pulley(point(x, y))],
    front: [line(point(x, y), hand), handle(hand)],
  })

/** Throwing a ball back over the head, out of a squat. */
const backwardThrow = side({
  works: ['FRONT_DELT', 'GLUTES', 'QUADS'],
  legs: {
    stand: [0, [-4, -4, -8, -9]],
    shin: [30, 16, 2, 2],
    thigh: [-82, -46, 4, 6],
  },
  foot: [0, 0, 24, 30],
  lean: [44, 26, -8, -16],
  arm: { upper: [166, 120, 24, -24], fore: [176, 118, 20, -30] },
  tempo: { out: 1.1, back: 1.9 },
  view: { width: 260, centre: -24 },
  gear: [thrown(0.8, [-64, 2])],
})

/** Squat down, then the legs send the weight up and the arms finish. */
export const thruster = (arm: SideLift['arm'], gear: Gear[], extra: Extras = {}) =>
  squat('none', {
    works: ['FRONT_DELT', 'QUADS', 'GLUTES'],
    legs: { stand: [0, -4], shin: [34, 20, 3, 2], thigh: [-98, -52, -4, -1] },
    lean: [20, 15, 2, 0],
    arm,
    tempo: { out: 1.5, back: 1.6 },
    view: { width: 230 },
    gear,
    ...extra,
  })

/** A bar fixed to the floor at one end, pressed up and away. */
const jammer = (single: boolean) =>
  thruster(
    {
      on: 'shoulder',
      elbow: [
        [2, 2, 8, 13],
        [15, 15, 2, -12],
      ],
      hand: [
        [11, 11, 18, 23.6],
        [2, 2, -11, -24.6],
      ],
    },
    [
      ({ hand }) => ({
        mid: [lever(point(104, -3), hand), barbell(shift(hand, 9, 7), 9)],
        front: [handle(hand)],
      }),
    ],
    {
      legs: { stand: [0, -4], shin: [24, 18, 12, 10], thigh: [-64, -40, 0, 8] },
      lean: [26, 22, 12, 12],
      view: { width: 250, centre: 34 },
      ...(single && { farArm: { on: 'trunk', hand: [4, 3], upperLength: 15, foreLength: 14 } }),
    },
  )

const across = (elbow: readonly [Track, Track], hand: readonly [Track, Track]) =>
  ({ on: 'shoulder', elbow, hand }) as const

/** The arms pump like a runner's. */
const pump = (from: number, to: number, late = 0) =>
  curve((p) => from + ((to - from) * (1 + Math.sin((p + late) * 2 * Math.PI))) / 2)

/** One arm drawn across the chest by the other. */
export const ACROSS_THE_CHEST = wide({
  works: FRONT,
  ...FACING,
  arm: across(
    [
      [3, 2, -9],
      [18, 10, 2],
    ],
    [
      [4, -12, -26],
      [34, 12, 2],
    ],
  ),
  otherArm: across(
    [
      [3, 7, 6],
      [18, 15, 12],
    ],
    [
      [4, 2, -7],
      [34, 14, 3],
    ],
  ),
  tempo: { out: 2.4, back: 1.8 },
  view: { width: 190 },
  gear: [],
})

/** The hands clasped overhead, palms to the ceiling. */
export const REACHING_UP = wide({
  works: ['FRONT_DELT', 'BACK'],
  ...FACING,
  arm: {
    on: 'shoulder',
    hand: [-8.6, [-22, -34]],
    fold: 1,
    upperLength: [15, 18.6],
    foreLength: [15, 17],
  },
  tempo: { out: 2.4, back: 1.8 },
  view: { width: 220 },
  gear: [],
})

export const MORE_SHOULDERS: Record<string, Demonstration> = {
  'front-two-dumbbell-raise': frontRaise(84, [dumbbells]),
  'front-dumbbell-raise': frontRaise(84, [dumbbells], { farArm: RESTING }),
  'front-plate-raise': frontRaise(78, [inHand((hand) => plate(shift(hand, 2, 0), 9))]),
  'single-dumbbell-raise': frontRaise(66, [inHand((hand) => dumbbell(hand, 90))]),
  'standing-dumbbell-straight-arm-front-delt-raise-above-head': frontRaise(4, [dumbbells]),
  'standing-front-barbell-raise-over-head': frontRaise(4, [bar(8)]),
  'front-incline-dumbbell-raise': side({
    works: FRONT,
    legs: ON_INCLINE,
    lean: INCLINE,
    arm: { upper: [98, 40, 8], fore: [94, 36, 4] },
    view: { width: 180, centre: 6 },
    gear: [inclineBench, dumbbells],
  }),
  // The cable comes from behind, past the hip.
  'front-cable-raise': frontRaise(84, [pulled(point(-46, -8), 'M-56 -1V-14H-46M-66 -1H-46')], {
    farArm: { on: 'trunk', hand: [4, 3], upperLength: 15, foreLength: 14 },
    view: { width: 210, centre: -4 },
  }),
  // Chest down on the pad, arms from hanging to level with the ears.
  'straight-raises-on-incline-bench': side({
    works: FRONT,
    legs: { hip: [-8, -46], ankle: [-34, -6] },
    foot: 30,
    lean: 50,
    arm: { upper: [178, 118, 62], fore: [176, 114, 58] },
    view: { width: 200, centre: 6 },
    gear: [
      () => ({
        back: [frame('M6 -52V-1M-8 -1H22')],
        far: [pad(point(1, -41), point(21, -58))],
      }),
      bar(9),
    ],
  }),

  'dumbbell-incline-shoulder-raise': inclineShoulderRaise([dumbbells]),
  'barbell-incline-shoulder-raise': inclineShoulderRaise([bar()]),
  'smith-incline-shoulder-raise': inclineShoulderRaise([
    () => ({ back: [frame('M-13 -1V-112M-23 -1H-3')] }),
    bar(),
  ]),

  'power-partials': lateral({ works: SHOULDERS }),
  // Held out level for time. The implements stand upright in the fists.
  crucifix: lateral({
    works: SHOULDERS,
    gear: [inBothHands((hand) => beam(shift(hand, 0, 6), shift(hand, 0, -24), 3))],
    arm: { upper: [150, 118, 92], fore: [140, 112, 90] },
    tempo: { out: 2, back: 1.6 },
    view: { width: 190 },
  }),
  // A little in front of the body rather than straight out, so the arms look shorter at the top.
  'dumbbell-scaption': lateral({
    works: SHOULDERS,
    arm: across(
      [curve((p) => 1 + 13 * Math.sin(p * 1.57)), curve((p) => 18.3 * Math.cos(p * 1.57))],
      [curve((p) => 2 + 25 * Math.sin(p * 1.57)), curve((p) => 35 * Math.cos(p * 1.57) - 2 * p)],
    ),
    gear: [inBothHands((hand) => dumbbell(hand, 90))],
  }),
  'standing-low-pulley-deltoid-raise': lateral({
    works: SHOULDERS,
    arm: across(
      [
        [-3, 9, 18.2],
        [17.6, 15, 1],
      ],
      [
        [-19, 14, 35],
        [23, 30, -1],
      ],
    ),
    otherArm: ON_HIP,
    rests: 'arm',
    view: { width: 200, centre: -6 },
    gear: [
      ({ hand }) => ({
        back: [frame('M-62 -1V-90M-72 -1H-52'), pulley(point(-62, -8))],
        front: [cable(point(-62, -8), hand), handle(hand)],
      }),
    ],
  }),
  // In front to shoulder height, down, then out to the sides.
  'alternating-deltoid-raise': lateral({
    works: SHOULDERS,
    cycle: 4.4,
    arm: across(
      [
        curve((p) => (p < 0.5 ? 0.6 : 0.6 + 17.6 * Math.sin((Math.PI / 2) * rise(p)))),
        curve((p) => 18.4 * Math.cos((Math.PI / 2) * rise(p))),
      ],
      [
        curve((p) => (p < 0.5 ? 1 : 1 + 34 * Math.sin((Math.PI / 2) * rise(p)))),
        curve((p) => 35.2 * Math.cos((Math.PI / 2) * rise(p))),
      ],
    ),
    gear: [inBothHands(dumbbellEnd)],
  }),
  'dumbbell-raise': uprightRow([inBothHands((hand) => dumbbell(hand))], 16, {
    works: SHOULDERS,
  }),
  'dumbbell-one-arm-upright-row': uprightRow([inHand((hand) => dumbbell(hand))], 8, {
    works: SHOULDERS,
    otherArm: RESTING,
    rests: 'arm',
  }),
  'smith-machine-one-arm-upright-row': uprightRow(
    [
      () => ({ back: [frame('M-46 -1V-118M46 -1V-118M-56 -1H-36M36 -1H56')] }),
      ({ hand }) => ({ front: [grip(point(0, hand.y), 48)] }),
    ],
    9,
    { works: SHOULDERS, otherArm: ON_HIP, rests: 'arm' },
  ),

  'back-flyes-with-bands': wide({
    works: REAR,
    ...FACING,
    arm: sweep(6, 92, 0, 0),
    view: { width: 190 },
    gear: [
      ({ hand, farHand }) => ({
        back: [frame('M0 -1V-96M-10 -1H10')],
        far: [band(point(0, -78), farHand), band(point(0, -78), hand)],
        front: [handle(farHand), handle(hand)],
      }),
    ],
  }),
  'band-pull-apart': wide({
    works: REAR,
    ...FACING,
    arm: sweep(8, 92, 0, 0),
    view: { width: 190 },
    gear: [({ hand, farHand }) => ({ front: [band(farHand, hand)] })],
  }),
  // From behind: the handles swing out and back on the machine's arms.
  'reverse-machine-flyes': wide({
    works: REAR,
    ...SITTING,
    arm: sweep(8, 96, 0, 0),
    view: { width: 170 },
    gear: [
      ({ hand, farHand }) => ({
        back: [
          frame('M0 -1V-96M-16 -1H16'),
          pad(point(-10, -26.4), point(10, -26.4)),
          lever(point(-3, -94), farHand),
          lever(point(3, -94), hand),
        ],
        front: [handle(farHand), handle(hand)],
      }),
    ],
  }),
  'cable-rope-rear-delt-rows': row([6, 2], [cableFrom(66, -50)], {
    works: REAR,
    arm: {
      on: 'shoulder',
      hand: [
        [33, 8],
        [5, 2],
      ],
      upperLength: [18.6, 14, 11],
    },
  }),
  'low-pulley-row-to-neck': row([6, -3], [cableFrom(66, -28)], {
    works: REAR,
    arm: {
      on: 'shoulder',
      hand: [
        [32, 7],
        [9, -3],
      ],
      upperLength: [18.6, 14, 12],
    },
  }),

  'external-rotation-with-band': rotation(-62, 78, [sidePull(-62, band)]),
  'external-rotation-with-cable': rotation(-62, 78, [sidePull(-62, cable)]),
  'internal-rotation-with-band': rotation(78, -62, [sidePull(62, band)]),
  'cable-internal-rotation': rotation(78, -62, [sidePull(62, cable, -14)], {
    hip: [0, -7],
    leg: { knee: [13, -6], ankle: [24, -4] },
    view: { width: 180 },
  }),
  // Lying on one side, the elbow on the ribs, the forearm turning up from the belly.
  'external-rotation': wide({
    works: FRONT,
    hip: [-6, -35],
    lean: 90,
    tilt: 90,
    leg: { knee: [-30, -32], ankle: [-54, -30] },
    otherLeg: { knee: [31, -40], ankle: [54, -38] },
    arm: { on: 'floor', hand: [41, -34], fold: 1, upperLength: 12, foreLength: 12 },
    otherArm: {
      on: 'shoulder',
      elbow: [18.2, 2],
      hand: [18, curve((p) => 2 + 16.6 * Math.sin(((40 - 115 * p) * Math.PI) / 180))],
    },
    view: { width: 180, centre: -4 },
    gear: [
      () => ({
        back: [
          frame('M-46 -1V-20M30 -1V-20M-54 -1H-38M22 -1H38'),
          pad(point(-58, -22.6), point(46, -22.6)),
        ],
      }),
      ({ farHand }) => ({ front: [dumbbellEnd(farHand)] }),
    ],
  }),

  // A steering wheel held at arm's length, pointing at the viewer.
  'car-drivers': wide({
    works: FRONT,
    ...FACING,
    arm: steering(1),
    otherArm: steering(-1),
    tempo: { out: 1.4, back: 1.4 },
    view: { width: 170 },
    gear: [
      ({ p }) => ({
        front: [
          solid(
            'M0 -10A10 10 0 1 1 0 10A10 10 0 1 1 0 -10ZM-1 -8.4V-4H1V-8.4Z',
            point(0, -75),
            -65 + 130 * p,
          ),
        ],
      }),
    ],
  }),
  'kneeling-arm-drill': side({
    works: FRONT,
    cycle: 0.9,
    legs: { hip: [-4, -27.6], ankle: [20, -4] },
    farLeg: { thigh: 184, shin: 272, foot: 62 },
    lean: 4,
    arm: { upper: pump(130, 236), fore: pump(40, 146) },
    farArm: { upper: pump(130, 236, 0.5), fore: pump(40, 146, 0.5) },
    view: { width: 180 },
    gear: [],
  }),
  // Each hand whips its own end of a rope that is fixed to the floor.
  'battling-ropes': side({
    works: FRONT,
    cycle: 0.9,
    legs: { stand: [0, -4], shin: 20, thigh: -46 },
    lean: 22,
    arm: { upper: pump(166, 96), fore: pump(150, 62) },
    farArm: { upper: pump(166, 96, 0.5), fore: pump(150, 62, 0.5) },
    view: { width: 250, centre: 46 },
    gear: [
      ({ hand, farHand }) => ({
        back: [frame('M152 -1V-8')],
        far: [rope(farHand, point(152, -5), 2.6)],
        front: [rope(hand, point(152, -5), 2.6)],
      }),
    ],
  }),

  'handstand-push-ups': side({
    works: ['FRONT_DELT', 'TRICEPS'],
    tempo: LOWERING_FIRST,
    legs: {
      shoulder: [
        [0, -2],
        [-37.4, -24],
      ],
      thigh: -4,
      shin: -4,
    },
    foot: 120,
    lean: 176,
    nod: [-22, -34],
    arm: { hand: [3, -2.6], fold: -1, upperLength: [18.6, 16] },
    view: { width: 230 },
    gear: [() => ({ back: [frame('M-16 -1V-136')] })],
  }),
  // Down with the arms in front, and up as they open out to the sides.
  'iron-cross': wide({
    works: ['FRONT_DELT', 'QUADS', 'GLUTES'],
    hip: [0, [-31, -54]],
    depth: [0.9, 1],
    leg: {
      knee: [
        [15, 7],
        [-27, -28.8],
      ],
      ankle: [10, -4],
    },
    arm: sweep(8, 90, 0, 0),
    order: 'legs in front',
    view: { width: 190 },
    gear: [inBothHands((hand) => dumbbell(hand))],
  }),
  'kettlebell-thruster': thruster(
    {
      on: 'shoulder',
      hand: [
        [9, 9, 8, 3],
        [0, 0, -8, -35],
      ],
      upperLength: [14, 14, 15.6, 18.6],
    },
    [inBothHands((hand, { p }) => solid('M-3 2L-4 7A6 6 0 1 0 4 7L3 2Z', hand, 40 - 30 * p))],
  ),
  'landmine-linear-jammer': jammer(false),
  'single-arm-linear-jammer': jammer(true),
  // The bar stays where it is while the elbows come round in front of it.
  'rack-delivery': side({
    works: FRONT,
    legs: STANDING,
    lean: [3, 0],
    arm: across(
      [
        [-2, 4, 13.6],
        [1, 9, 6],
      ],
      [
        [7, 8, 7.4],
        [13, 4, -4],
      ],
    ),
    tempo: { out: 1, back: 1.4 },
    view: { width: 200 },
    gear: [bar()],
  }),

  'backward-medicine-ball-throw': backwardThrow,
  'medicine-ball-scoop-throw': backwardThrow,
  'standing-two-arm-overhead-throw': side({
    works: ['FRONT_DELT', 'BACK', 'ABS'],
    legs: {
      stand: [0, -4],
      shin: [4, 16, 8, 6],
      thigh: [-2, -14, -2, -12],
    },
    lean: [0, -16, 4, 26],
    arm: { upper: [110, 4, 24, 74], fore: [60, -70, -8, 76] },
    tempo: { out: 1.3, back: 1.7 },
    view: { width: 260, centre: 24 },
    gear: [thrown(0.86, [52, 2])],
  }),
  'return-push-from-stance': side({
    works: ['FRONT_DELT', 'CHEST', 'TRICEPS'],
    legs: { stand: [0, -4], shin: [24, 24, 14, 10], thigh: [-62, -62, -28, -14] },
    lean: [36, 36, 22, 16],
    arm: across(
      [
        [4, -4, 16, 17.4],
        [14, 14, 6, 5],
      ],
      [
        [20, 9, 32, 34],
        [7, 9, 4, 4],
      ],
    ),
    tempo: { out: 1.1, back: 1.3 },
    view: { width: 240, centre: 36 },
    gear: [
      ({ hand, p }) => {
        // In from the left of the throw, caught, and straight back out.
        const away = p < 0.25 ? 1 - p * 4 : Math.max(0, (p - 0.78) / 0.22)
        return { mid: [ball(shift(hand, 2 + 46 * away, -3), 7)] }
      },
    ],
  }),
  'sled-overhead-backward-walk': side({
    works: FRONT,
    cycle: 1.4,
    legs: { hip: [-4, -51], ...foot(WALK, 0, { back: true }) },
    foot: foot(WALK, 0, { back: true }).foot,
    farLeg: foot(WALK, 0.5, { back: true }),
    lean: -8,
    arm: { upper: 10, fore: 12 },
    view: { width: 260, centre: 40 },
    gear: [
      passing(WALK, { back: true }),
      ({ hand, farHand }) => ({
        back: [sled(112, 1)],
        far: [rope(point(112, -5), farHand)],
        front: [rope(point(112, -5), hand), handle(hand)],
      }),
    ],
  }),

  'shoulder-raise': wide({
    works: ['FRONT_DELT', 'TRAPS'],
    ...FACING,
    shrug: [0, 6],
    arm: { upper: 176, fore: 178 },
    tempo: { out: 1.6, back: 1.6 },
    view: { width: 170 },
    gear: [],
  }),
  // Forward, up, back and down, from the side where the circle shows.
  'shoulder-circles': side({
    works: ['FRONT_DELT', 'TRAPS'],
    cycle: 2.4,
    legs: STANDING,
    lean: 0,
    shrug: curve((p) => 2 - 3.4 * Math.cos(2 * Math.PI * p)),
    retract: curve((p) => -3.4 * Math.sin(2 * Math.PI * p)),
    arm: RESTING,
    view: { width: 170 },
    gear: [],
  }),
  // One arm comes across the chest and the other hand draws it closer.
  'shoulder-stretch': ACROSS_THE_CHEST,

  // The far hand pulls the wrist across and up, from the hip to shoulder height.
  'side-wrist-pull': wide({
    works: FRONT,
    ...FACING,
    arm: across(
      [
        [1, -4, -10],
        [17, 12, 2],
      ],
      [
        [-14, -20, -27],
        [25, 17, 0],
      ],
    ),
    otherArm: across(
      [
        [4, 8, 14],
        [17, 14, 9],
      ],
      [
        [-5, 1, 6],
        [25, 17, 0],
      ],
    ),
    tempo: { out: 2.4, back: 1.8 },
    view: { width: 190 },
    gear: [],
  }),
  'upward-stretch': REACHING_UP,

  // A stick held behind the hips comes up behind the back.
  'round-the-world-shoulder-stretch': side({
    works: FRONT,
    legs: STANDING,
    lean: [0, 8],
    arm: { upper: [188, 232], fore: [186, 236] },
    tempo: { out: 2.4, back: 1.8 },
    view: { width: 200, centre: -4 },
    gear: [inHand((hand) => handle(hand))],
  }),
  // The hands keep hold of the chair's back while the trunk moves forward.
  'chair-upper-body-stretch': side({
    works: ['FRONT_DELT', 'CHEST'],
    legs: { hip: [-2, -29], ankle: [18, -4] },
    lean: [4, 34],
    nod: [0, 10],
    arm: { hand: [-20, [-45, -46]], fold: 1 },
    tempo: { out: 2.4, back: 1.8 },
    view: { width: 180 },
    gear: [
      () => ({
        back: [
          frame('M-18 -1V-50M4 -1V-20'),
          pad(point(-16, -21.2), point(8, -21.2)),
          pad(point(-19, -34), point(-20, -50), 3),
        ],
      }),
    ],
  }),
  // A helper behind draws the straight arms back.
  'seated-front-deltoid': side({
    works: ['FRONT_DELT', 'CHEST'],
    legs: { hip: [6, -6.4], ankle: [46, -4] },
    lean: [6, 10],
    arm: { upper: [212, 242], fore: [214, 248] },
    tempo: { out: 2.4, back: 1.8 },
    view: { width: 200 },
    gear: [
      mat(-16, 60),
      partner({
        hip: point(-52, -28),
        lean: 14,
        legs: [
          [point(-34, -24), point(-34, -4)],
          [point(-52, -4), point(-74, -4)],
        ],
        holds: ({ hand }) => [hand],
      }),
    ],
  }),
}

/** 0 to 1 and back, twice over the cycle. */
function rise(p: number) {
  const along = (p * 4) % 2
  const steady = along < 1 ? along : 2 - along
  return (steady + (1 - Math.cos(4 * Math.PI * p)) / 2) / 2
}
/** A hand on this side of a wheel in front of the chest. */
function steering(way: 1 | -1): WideLift['arm'] {
  const angle = (p: number) => (way * (-65 + 130 * p) * Math.PI) / 180
  const x = (p: number) => 9 * Math.cos(angle(p))
  const y = (p: number) => -75 + 9 * Math.sin(angle(p))
  return {
    on: 'floor',
    elbow: [curve((p) => 8 + x(p) * 0.5), curve((p) => -74 + (y(p) + 75) * 0.5)],
    hand: [curve(x), curve(y)],
  }
}
