import type { Muscle } from '@/lib/validation/domain'
import { point, shift, step } from '../body'
import type { Demonstration } from '../draw'
import { block, dumbbellEnd, frame, pad, solid } from '../gear'
import { RUN, bounce, foot, passing, swings } from '../gait'
import { curve, side, track, wide, type Gear, type SideLift, type WideLift } from '../pose'
import { jump, switchLunge } from './calisthenics'
import { LEGS } from './legs'
import { pushUp } from './presses'

type Extras = Partial<SideLift>
const JUMPING = ['HAMSTRINGS', 'GLUTES', 'QUADS'] as const
const SIDEWAYS = ['ADDUCTORS', 'GLUTES', 'QUADS'] as const

/** One moment of a jump seen from the side. */
interface Moment {
  hip: readonly [number, number]
  ankle: readonly [number, number]
  foot?: number
  lean: number
  /** The arm's two angles. */
  arm: readonly [upper: number, fore: number]
  far?: readonly [number, number]
  farFoot?: number
}
const moved = (moment: Moment, x: number, y = 0): Moment => ({
  ...moment,
  hip: [moment.hip[0] + x, moment.hip[1] + y],
  ankle: [moment.ankle[0] + x, moment.ankle[1] + y],
  far: moment.far && [moment.far[0] + x, moment.far[1] + y],
})

const leap = (
  works: readonly Muscle[],
  moments: readonly Moment[],
  gear: Gear[] = [],
  extra: Extras = {},
) => {
  const all = (value: (moment: Moment) => number) => moments.map(value)
  return side({
    works,
    legs: {
      hip: [all(({ hip }) => hip[0]), all(({ hip }) => hip[1])],
      ankle: [all(({ ankle }) => ankle[0]), all(({ ankle }) => ankle[1])],
    },
    foot: all((moment) => moment.foot ?? 0),
    farLeg: {
      ankle: [
        all(({ far, ankle }) => far?.[0] ?? ankle[0] + 2.6),
        all(({ far, ankle }) => far?.[1] ?? ankle[1] - 1.2),
      ],
      foot: all((moment) => moment.farFoot ?? moment.foot ?? 0),
    },
    lean: all(({ lean }) => lean),
    arm: { upper: all(({ arm }) => arm[0]), fore: all(({ arm }) => arm[1]) },
    steps: Math.max(12, (moments.length - 1) * 5),
    tempo: { out: 0.4 * moments.length, back: 1.4 },
    view: { width: 240 },
    gear,
    ...extra,
  })
}

const READY: Moment = { hip: [0, -53], ankle: [0, -4], lean: 2, arm: [178, 168] }
const DIP: Moment = { hip: [-11, -40], ankle: [0, -4], lean: 34, arm: [214, 200] }
const OFF: Moment = { hip: [5, -56], ankle: [-3, -8], foot: 36, lean: 10, arm: [110, 84] }
const TUCKED: Moment = { hip: [0, -66], ankle: [3, -32], foot: 8, lean: 20, arm: [84, 64] }
const LANDED: Moment = { hip: [-9, -42], ankle: [0, -4], lean: 30, arm: [108, 84] }

const box =
  (from: number, to: number, height: number): Gear =>
  () => ({ back: [block(from, to, height)] })
const onto = (height: number, x = 44): Moment[] => [
  moved(READY, -24),
  moved(DIP, -24),
  moved(OFF, -24),
  moved(TUCKED, 4, -height * 0.9),
  moved(LANDED, x - 14, -height),
  moved(READY, x - 14, -height),
]
/** Over something low, landing with bent knees, and off again. */
const over = (gear: Gear, works: readonly Muscle[] = LEGS) =>
  leap(
    works,
    [
      moved(DIP, -34),
      moved(OFF, -30),
      moved(TUCKED, 0, -4),
      moved({ ...OFF, foot: 0, arm: [110, 90], lean: 14 }, 26, -4),
      moved(LANDED, 34),
    ],
    [gear],
    { view: { width: 220 }, tempo: { out: 1.5, back: 1.5 } },
  )
const hurdle =
  (height: number): Gear =>
  () => ({ back: [frame(`M0 -1V${-height}M-6 -1H6`)] })
const cone: Gear = () => ({ back: [solid('M-7 -1H7L1.6 -14H-1.6Z')] })

/** Off one box, a soft landing between, and straight up again. */
const betweenBoxes = (second: number, first = 18, to = 40) =>
  leap(
    LEGS,
    [
      moved(READY, -46, -first),
      moved({ ...READY, lean: 8, arm: [190, 180] }, -30, -first + 2),
      moved({ ...DIP, arm: [200, 190] }, -8),
      moved(OFF, -6),
      moved(TUCKED, 14, -second * 0.9),
      moved(LANDED, to, -second),
      moved(READY, to, -second),
    ],
    [() => ({ back: [block(-64, -38, first), block(26, 58, second)] })],
    { view: { width: 260 } },
  )

/** One foot up on a box does the pushing; the other hangs or comes down. */
const offBox = (moments: readonly Moment[]) => leap(LEGS, moments, [box(8, 38, 18)])
const FOOT_ON_BOX: Moment = {
  hip: [-3, -47],
  ankle: [18, -22],
  lean: 22,
  arm: [210, 190],
  far: [-15, -6],
  farFoot: 16,
}
const OVER_BOX: Moment = {
  hip: [14, -80],
  ankle: [14, -33],
  foot: 34,
  lean: 4,
  arm: [70, 30],
  far: [2, -46],
  farFoot: 20,
}

/** One moment of a jump seen from the front. The feet are given as they are in the picture. */
interface FrontMoment {
  hip: readonly [number, number]
  right: readonly [number, number]
  left: readonly [number, number]
  lean?: number
  /** How far the arms are out: 180 hangs. */
  arm?: number
}
const sideways = (
  works: readonly Muscle[],
  moments: readonly FrontMoment[],
  gear: Gear[] = [],
  extra: Partial<WideLift> = {},
) => {
  const all = (value: (moment: FrontMoment) => number) => moments.map(value)
  const leg = (sign: 1 | -1, ankle: (moment: FrontMoment) => readonly [number, number]) => {
    const knee = (moment: FrontMoment) => {
      const [x, y] = ankle(moment)
      const hip = [moment.hip[0] + 4.6 * sign, moment.hip[1]] as const
      const apart = Math.hypot(x - hip[0], y - hip[1])
      // Bent knees point mostly at the viewer and a little outward.
      const out = Math.sqrt(Math.max(0, 625 - (apart / 2) ** 2)) * 0.34
      return [sign * ((x + hip[0]) / 2) + out, (y + hip[1]) / 2 - out * 0.3] as const
    }
    return {
      knee: [all((moment) => knee(moment)[0]), all((moment) => knee(moment)[1])],
      ankle: [all((moment) => sign * ankle(moment)[0]), all((moment) => ankle(moment)[1])],
    } as const
  }
  const arms = all(({ arm = 150 }) => arm)
  return wide({
    works,
    hip: [all(({ hip }) => hip[0]), all(({ hip }) => hip[1])],
    lean: all(({ lean = 0 }) => lean),
    leg: leg(1, ({ right }) => right),
    otherLeg: leg(-1, ({ left }) => left),
    arm: { upper: arms, fore: arms.map((angle) => angle - 90), foreLength: 13 },
    steps: Math.max(12, (moments.length - 1) * 5),
    tempo: { out: 0.36 * moments.length, back: 0.36 * moments.length },
    view: { width: 220 },
    gear,
    ...extra,
  })
}
const FEET = { right: [7, -4], left: [-7, -4] } as const
const at = (x: number, y: number, moment: FrontMoment): FrontMoment => ({
  ...moment,
  hip: [moment.hip[0] + x, moment.hip[1] + y],
  right: [moment.right[0] + x, moment.right[1] + y],
  left: [moment.left[0] + x, moment.left[1] + y],
})
const CROUCH: FrontMoment = { hip: [0, -42], ...FEET, arm: 160 }
const AIR: FrontMoment = { hip: [0, -64], right: [7, -26], left: [-7, -26], arm: 118 }
const TALL: FrontMoment = { hip: [0, -53.5], ...FEET, arm: 168 }

/** Both feet, or one, from this side of it to the other. */
const hopOver = (works: readonly Muscle[], gear: Gear[], height = 0, oneLeg = false) => {
  const one = (moment: FrontMoment): FrontMoment =>
    oneLeg
      ? {
          ...moment,
          right: [moment.hip[0] + 2, moment.right[1]],
          left: [moment.hip[0] - 6, moment.hip[1] + 32],
        }
      : moment
  return sideways(
    works,
    [
      at(-26, 0, one(CROUCH)),
      at(-20, -2, one({ ...TALL, lean: 8 })),
      at(0, -height, one(AIR)),
      at(22, -2, one({ ...TALL, lean: 2 })),
      at(26, 0, one(CROUCH)),
    ],
    gear,
  )
}

/** Knees high, off one foot and then the other. */
const MARCH = {
  x: [4, 2, 0, -2, -4, -5, -3, 2, 7, 10, 9, 7],
  y: [-5, -4, -4, -4, -5, -8, -15, -23, -28, -26, -18, -9],
  foot: [0, 0, 0, 0, 12, 28, 34, 24, 8, 0, -4, -4],
  ground: 48,
}
const pumping = {
  arm: { upper: swings(138, 226, 0.5), fore: swings(40, 142, 0.5) },
  farArm: { upper: swings(138, 226), fore: swings(40, 142) },
} as const
export const running = (
  path: typeof RUN,
  cycle: number,
  extra: Extras = {},
  size: { reach?: number; lift?: number } = {},
) => {
  const near = foot(path, 0, size)
  return side({
    works: LEGS,
    cycle,
    legs: { hip: [0, bounce(-50.6, 1)], ...near },
    foot: near.foot,
    farLeg: foot(path, 0.5, size),
    lean: 8,
    steps: 16,
    ...pumping,
    view: { width: 200 },
    gear: [passing(path)],
    ...extra,
  })
}

/** Where the toes stay, and how far the straight legs tip forward over them. */
const WORM = point(-38, -7)
const TIPPED = [-8, 12, 40, 68]
const ARMS_UP = { upper: [176, 214, 206, 110, 12], fore: [168, 200, 190, 70, 6] } as const

export const JUMPS: Record<string, Demonstration> = {
  'bench-jump': leap(
    LEGS,
    [
      moved(DIP, -40),
      moved(OFF, -36),
      moved(TUCKED, 0, -24),
      moved({ ...OFF, foot: 0, arm: [110, 90] }, 34, -8),
      moved(LANDED, 44),
    ],
    [() => ({ back: [frame('M-7 -1V-20M7 -1V-20'), pad(point(-11, -21.6), point(11, -21.6))] })],
    { tempo: { out: 1.6, back: 1.6 } },
  ),
  'front-box-jump': leap(JUMPING, onto(20), [box(16, 54, 20)]),
  'box-jump-multiple-response': leap(JUMPING, onto(20).slice(1, 5), [box(16, 54, 20)], {
    tempo: { out: 1.2, back: 1.2 },
  }),
  'quick-leap': leap(
    LEGS,
    [
      moved(DIP, -30),
      moved(OFF, -28),
      moved(TUCKED, 0, -17),
      moved(LANDED, 20, -16),
      moved({ ...OFF, arm: [40, 20] }, 22, -26),
      moved({ ...OFF, foot: 10, arm: [70, 50] }, 46, -16),
      moved(LANDED, 56),
    ],
    [box(6, 36, 16)],
    { view: { width: 250, centre: 10 } },
  ),
  'dumbbell-seated-box-jump': leap(
    LEGS,
    [
      { hip: [-44, -27], ankle: [-20, -4], lean: 6, arm: [150, 42] },
      { hip: [-38, -32], ankle: [-22, -4], lean: 44, arm: [150, 42] },
      moved({ ...OFF, arm: [150, 42] }, -18),
      moved({ ...TUCKED, arm: [150, 42] }, 8, -15),
      moved({ ...LANDED, arm: [150, 42] }, 30, -17),
    ],
    [
      () => ({
        back: [
          frame('M-60 -1V-18M-40 -1V-18'),
          pad(point(-64, -20), point(-38, -20)),
          block(16, 52, 17),
        ],
      }),
      ({ hand }) => ({ front: [dumbbellEnd(hand)] }),
    ],
    { tempo: { out: 1.8, back: 1.8 } },
  ),
  'hurdle-hops': over(hurdle(18), JUMPING),
  'front-cone-hops-or-hurdle-hops': over(cone),
  'linear-depth-jump': betweenBoxes(20, 20),
  'depth-jump-leap': betweenBoxes(30, 16),
  'standing-long-jump': leap(
    LEGS,
    [
      moved(READY, -50),
      moved(DIP, -50),
      moved({ ...OFF, hip: [14, -51], lean: 30, arm: [64, 50] }, -50),
      { hip: [4, -52], ankle: [2, -18], foot: 20, lean: 24, arm: [70, 56] },
      { hip: [24, -42], ankle: [44, -12], foot: -14, lean: 26, arm: [104, 90] },
      moved({ ...LANDED, hip: [-10, -36] }, 48),
    ],
    [],
    { view: { width: 230 } },
  ),
  'frog-hops': leap(
    LEGS,
    [
      { hip: [-38, -25], ankle: [-28, -4], lean: 24, arm: [-30, -160] },
      { hip: [-20, -46], ankle: [-30, -8], foot: 36, lean: 20, arm: [-30, -160] },
      { hip: [-2, -46], ankle: [0, -14], foot: 16, lean: 18, arm: [-30, -160] },
      { hip: [18, -25], ankle: [28, -4], lean: 24, arm: [-30, -160] },
    ],
    [],
    { tempo: { out: 1.2, back: 1.5 }, view: { width: 190 } },
  ),
  'rocket-jump': jump(18, ARMS_UP, [], { view: { width: 270 }, steps: 20 }),
  // The heels come up behind, then the legs straighten to land.
  'double-leg-butt-kick': leap(
    LEGS,
    [READY, DIP, OFF, { hip: [2, -66], ankle: [-15, -46], foot: 78, lean: 4, arm: [100, 74] }],
    [],
    { tempo: { out: 1.3, back: 1.1 } },
  ),
  'single-leg-butt-kick': leap(
    LEGS,
    [
      { ...READY, far: [12, -32], farFoot: 10 },
      { ...DIP, far: [6, -24], farFoot: 10 },
      { ...OFF, far: [17, -38], farFoot: 6 },
      {
        hip: [2, -68],
        ankle: [-15, -47],
        foot: 78,
        lean: 4,
        arm: [100, 74],
        far: [20, -46],
        farFoot: 6,
      },
    ],
    [],
    { tempo: { out: 1.3, back: 1.1 } },
  ),
  // The knees come up to the hands, not the chest down to the knees.
  'knee-tuck-jump': leap(
    JUMPING,
    [
      { ...READY, arm: [150, 88] },
      { ...DIP, hip: [-9, -43], lean: 24, arm: [150, 88] },
      { ...OFF, arm: [150, 88] },
      { hip: [0, -70], ankle: [7, -48], foot: 20, lean: 4, arm: [150, 88] },
    ],
    [],
    { tempo: { out: 1.3, back: 1.1 } },
  ),
  'scissors-jump': switchLunge({ upper: [200, 130, 80, 130, 200], fore: [190, 90, 40, 90, 190] }),
  // The feet meet in the air and go back to where they were.
  'split-jump': leap(
    LEGS,
    [
      { hip: [-4, -30], ankle: [20, -4], lean: 3, arm: [200, 180], far: [-28, -9], farFoot: 50 },
      {
        hip: [-2, -52],
        ankle: [12, -7],
        foot: 20,
        lean: 3,
        arm: [130, 90],
        far: [-16, -10],
        farFoot: 44,
      },
      { hip: [0, -66], ankle: [1, -18], foot: 36, lean: 2, arm: [70, 30] },
    ],
    [],
    { tempo: { out: 1, back: 1 } },
  ),
  'single-leg-hop-progression': leap(
    LEGS,
    [
      moved({ ...DIP, hip: [-8, -44], lean: 26, far: [-12, -24], farFoot: 40 }, -32),
      moved({ ...OFF, far: [10, -32], farFoot: 10 }, -30),
      moved({ ...TUCKED, hip: [0, -61], far: [13, -34], farFoot: 0 }, 0, -1),
      moved({ ...LANDED, hip: [-7, -45], far: [-14, -26], farFoot: 40 }, 32),
    ],
    [cone],
    { tempo: { out: 1.4, back: 1.5 }, view: { width: 210 } },
  ),
  'bench-sprint': offBox([
    FOOT_ON_BOX,
    { ...OVER_BOX, hip: [8, -74], ankle: [6, -28], far: [16, -36] },
    {
      hip: [-3, -47],
      ankle: [-15, -6],
      foot: 16,
      lean: 22,
      arm: [150, 110],
      far: [18, -23],
      farFoot: 0,
    },
  ]),
  'single-leg-push-off': offBox([FOOT_ON_BOX, OVER_BOX]),
  'single-leg-stride-jump': offBox([FOOT_ON_BOX, { ...OVER_BOX, far: [30, -60], farFoot: 4 }]),
  // Up onto one box, the other knee driving, and down beyond it.
  'box-skip': leap(
    JUMPING,
    [
      { hip: [-36, -50], ankle: [-28, -4], lean: 16, arm: [200, 180], far: [-52, -7], farFoot: 30 },
      { hip: [-18, -60], ankle: [-26, -12], foot: 36, lean: 14, arm: [120, 80], far: [0, -40] },
      { hip: [4, -66], ankle: [0, -40], foot: 40, lean: 12, arm: [140, 90], far: [6, -23] },
      {
        hip: [22, -78],
        ankle: [34, -52],
        foot: 10,
        lean: 12,
        arm: [90, 50],
        far: [14, -32],
        farFoot: 34,
      },
      { hip: [42, -50], ankle: [48, -6], lean: 18, arm: [150, 110], far: [32, -26], farFoot: 44 },
    ],
    [box(-10, 18, 18)],
    { view: { width: 240 }, tempo: { out: 1.9, back: 1.6 } },
  ),
  'step-up-with-knee-raise': leap(
    ['GLUTES', 'QUADS'],
    [
      { hip: [-10, -52], ankle: [12, -22], lean: 14, arm: [180, 110], far: [-16, -6], farFoot: 12 },
      { hip: [0, -60], ankle: [12, -22], lean: 16, arm: [170, 90], far: [-10, -16], farFoot: 40 },
      { hip: [12, -71.6], ankle: [12, -22], lean: 2, arm: [160, 70], far: [34, -50], farFoot: 0 },
    ],
    [box(2, 34, 18)],
    { tempo: { out: 1.4, back: 1.5 }, view: { width: 220 } },
  ),
  'incline-push-up-depth-jump': pushUp({
    feet: 16,
    legs: { stand: [-46, -23], shin: [80, 93, 77, 76], thigh: [80, 93, 77, 76] },
    lean: [80, 93, 77, 76],
    foot: [72, 85, 69, 68],
    arm: {
      hand: [
        [30, 30, 31, 31],
        [-2.5, -2.5, -11, -9.5],
      ],
      upperLength: [18.6, 16, 18.6, 18.6],
      fold: 1,
    },
    tempo: { out: 1.6, back: 1.4 },
    gear: [() => ({ back: [block(-60, -36, 16), block(20, 42, 7)] })],
  }),

  'star-jump': sideways(
    LEGS,
    [
      { hip: [0, -36], ...FEET, arm: 172 },
      { hip: [0, -56], right: [9, -7], left: [-9, -7], arm: 130 },
      { hip: [0, -68], right: [30, -28], left: [-30, -28], arm: 50 },
    ],
    [],
    {
      arm: { upper: [172, 120, 52], fore: [172, 116, 48] },
      tempo: { out: 1, back: 1 },
      view: { width: 250 },
    },
  ),
  'lateral-bound': sideways(SIDEWAYS, [
    { hip: [-20, -40], right: [14, -4], left: [-28, -4], lean: -6, arm: 150 },
    { hip: [-6, -52], right: [16, -12], left: [-28, -6], lean: 10 },
    { hip: [8, -54], right: [28, -12], left: [-14, -18], lean: 6, arm: 130 },
    { hip: [20, -40], right: [28, -4], left: [-14, -4], lean: 6, arm: 150 },
  ]),
  'side-hop-sprint': hopOver(LEGS, [cone]),
  'lateral-cone-hops': hopOver(SIDEWAYS, [cone]),
  'single-leg-lateral-hop': hopOver(LEGS, [cone], 0, true),
  'lateral-box-jump': sideways(
    SIDEWAYS,
    [
      at(-26, 0, TALL),
      at(-26, 0, CROUCH),
      at(-18, -4, { ...TALL, lean: 8 }),
      at(2, -14, AIR),
      at(18, -18, CROUCH),
      at(18, -18, TALL),
    ],
    [box(2, 34, 18)],
    { view: { width: 230 } },
  ),
  'side-standing-long-jump': sideways(LEGS, [
    at(-38, 0, CROUCH),
    { hip: [-22, -50], right: [-20, -12], left: [-42, -6], lean: 18, arm: 130 },
    { hip: [6, -58], right: [22, -18], left: [-16, -24], lean: 8, arm: 110 },
    at(38, 0, CROUCH),
  ]),
  // One foot on the box, one on the floor, swapping sides each time.
  'side-to-side-box-shuffle': sideways(
    LEGS,
    [
      { hip: [-12, -46], right: [0, -18], left: [-24, -4] },
      { hip: [0, -68], right: [8, -28], left: [-8, -28], arm: 120 },
      { hip: [12, -46], right: [24, -4], left: [0, -18] },
    ],
    [box(-13, 13, 14)],
  ),
  'stride-jump-crossover': sideways(
    LEGS,
    [
      { hip: [-12, -50], right: [0, -22], left: [-24, -4] },
      { hip: [0, -80], right: [5, -33], left: [-9, -46], arm: 70 },
      { hip: [12, -50], right: [24, -4], left: [0, -22] },
    ],
    [box(-13, 13, 18)],
    { view: { width: 240 } },
  ),

  'fast-skipping': running(MARCH, 0.8),
  'moving-claw-series': running(RUN, 0.9, { works: JUMPING }),
  'trail-running-walking': running(RUN, 0.9),
  // The hands stay on the wall and the knees take turns.
  'linear-acceleration-wall-drill': side({
    works: JUMPING,
    cycle: 1.1,
    legs: { hip: [-10, -44], ...foot(MARCH, 0, { at: -32, reach: 1.4, lift: 1.1 }) },
    foot: 26,
    farLeg: { ...foot(MARCH, 0.5, { at: -32, reach: 1.4, lift: 1.1 }), foot: 26 },
    lean: 38,
    arm: { hand: [39, -76], fold: 1 },
    view: { width: 200 },
    gear: [() => ({ back: [frame('M42 -1V-118')] })],
  }),
  // Down low with the weight over the front foot, and away.
  'linear-3-part-start-technique': leap(
    JUMPING,
    [
      { hip: [-30, -50], ankle: [-22, -4], lean: 20, arm: [180, 160], far: [-44, -7], farFoot: 28 },
      {
        hip: [-40, -40],
        ankle: [-22, -4],
        lean: 100,
        arm: [176, 172],
        far: [-46, -7],
        farFoot: 34,
      },
      { hip: [-16, -46], ankle: [-24, -7], foot: 34, lean: 52, arm: [230, 150], far: [4, -24] },
      { hip: [6, -49], ankle: [-14, -22], foot: 60, lean: 34, arm: [110, 30], far: [16, -6] },
    ],
    [],
    { view: { width: 220 }, tempo: { out: 1.9, back: 1.9 } },
  ),
  'mountain-climbers': side({
    works: ['QUADS', 'ABS'],
    cycle: 1,
    steps: 18,
    legs: { hip: [-16, -36], ankle: [swings(-54, -14), climbing(0)] },
    foot: 36,
    farLeg: { ankle: [swings(-54, -14, 0.5), climbing(0.5)], foot: 36 },
    lean: 92,
    nod: -16,
    arm: { hand: [15, -2.6] },
    view: { width: 180, centre: -10 },
    gear: [],
  }),
  groiners: side({
    works: ['ADDUCTORS', 'GLUTES', 'HAMSTRINGS'],
    legs: {
      hip: [
        [-20, -16, -16],
        [-26, -38, -32],
      ],
      ankle: [
        [-66, -30, 4],
        [-7, -14, -4],
      ],
    },
    foot: [66, 50, 0],
    lean: [80, 92, 82],
    nod: [-10, -20, -20],
    arm: { hand: [12, -2.6] },
    tempo: { out: 0.9, back: 0.9 },
    view: { width: 180, centre: -14 },
    gear: [],
  }),
  // The hands walk out until the body is one line, and the legs never bend.
  inchworm: side({
    works: ['HAMSTRINGS', 'ABS'],
    legs: {
      hip: [
        curve((p) => step(WORM, track(TIPPED, p), 49.4).x),
        curve((p) => step(WORM, track(TIPPED, p), 49.4).y),
      ],
      ankle: [WORM.x, WORM.y],
    },
    foot: [0, 12, 34, 60],
    lean: [146, 130, 108, 78],
    arm: {
      hand: [
        [-20, 0, 25, 40],
        [-2.6, -2.6, -2.6, -2.6],
      ],
    },
    tempo: { out: 2.6, back: 2.6 },
    view: { width: 190, centre: 0 },
    gear: [],
  }),
  // Both feet just clear the floor as the rope passes under them.
  'rope-jumping': side({
    works: ['QUADS', 'CALVES'],
    cycle: 0.8,
    legs: { hip: [0, bounceOnce(-52, -59)], ankle: [0, bounceOnce(-4.6, -12)] },
    foot: bounceOnce(6, 30),
    lean: 2,
    arm: { upper: 196, fore: 110 },
    view: { width: 220 },
    gear: [
      ({ hand, p }) => ({
        front: [
          solid(
            'M0 -1Q34 -22 62 -4Q68 0 62 4Q34 22 0 1Q32 20 60 3Q65 0 60 -3Q32 -20 0 -1Z',
            shift(hand, 0, 0),
            270 + 360 * p,
          ),
        ],
      }),
    ],
  }),
}

function climbing(late: number): number[] {
  return Array.from(
    { length: 13 },
    (_, index) => -7 - 5 * Math.max(0, -Math.sin((index / 12 + late) * 2 * Math.PI)),
  )
}
function bounceOnce(low: number, high: number): number[] {
  return Array.from({ length: 13 }, (_, index) => {
    const up = Math.max(0, -Math.cos((index / 12) * 2 * Math.PI))
    return low + (high - low) * up
  })
}
