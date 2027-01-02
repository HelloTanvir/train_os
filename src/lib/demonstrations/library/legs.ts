import type { Muscle } from '@/lib/validation/domain'
import { LENGTH, onTrunk, point, shift, step } from '../body'
import { type Demonstration, LIFTING_FIRST, LOWERING_FIRST } from '../draw'
import {
  barbell,
  beam,
  block,
  cable,
  dumbbell,
  dumbbellEnd,
  frame,
  handle,
  lever,
  longBar,
  pad,
  roller,
} from '../gear'
import { HINGES as OWN_HINGES } from '../lifts/hinges'
import { SQUATS as OWN } from '../lifts/squats'
import {
  curve,
  side,
  track,
  wide,
  type Gear,
  type SideLift,
  type Track,
  type WideLift,
} from '../pose'
import {
  bar,
  barOnBack,
  cableFrom,
  handsOnBackBar,
  hangingDumbbells,
  leanOver,
  levered,
  mat,
} from '../setups'

type Extras = Partial<SideLift>
export const LEGS = ['QUADS', 'GLUTES'] as const

const hipOver = (ankle: readonly [number, number], shin: number, thigh: number) =>
  step(step(point(ankle[0], ankle[1]), shin, LENGTH.shin), thigh, LENGTH.thigh)

/** Where each way of holding the weight puts it on the trunk, so it can stay over the foot. */
export const CARRIED = {
  back: { along: 30, front: -5.3, arm: handsOnBackBar, gear: barOnBack },
  front: {
    along: 29,
    front: 6.6,
    arm: { hand: [30.6, 6.6], on: 'trunk', fold: -1, upperLength: 16, foreLength: 17 },
    gear: ({ shoulder, lean }) => ({ front: [barbell(step(shoulder, lean + 78, 7))] }),
  },
  sides: { along: 29, front: 0, arm: { upper: 181, fore: 179 }, gear: hangingDumbbells },
  none: {
    along: 26,
    front: 2,
    arm: {
      on: 'shoulder',
      hand: [
        [3, 31],
        [34, 2],
      ],
    },
    gear: () => ({}),
  },
} satisfies Record<string, { along: number; front: number; arm: SideLift['arm']; gear: Gear }>

/** Down and up, with the weight staying over the middle of the foot. */
export const squat = (
  carried: keyof typeof CARRIED,
  {
    shin = 33,
    thigh = 97,
    works = LEGS,
    over = 4,
    gear = [],
    ...extra
  }: {
    shin?: number
    thigh?: number
    works?: readonly Muscle[]
    over?: number
    gear?: readonly Gear[]
  } & Extras = {},
) => {
  const held = CARRIED[carried]
  const shins = [3, shin]
  const thighs = [-3, -thigh]
  return side({
    works,
    tempo: LOWERING_FIRST,
    legs: { stand: [0, -4], shin: shins, thigh: thighs },
    lean: curve((p) =>
      leanOver(hipOver([0, -4], track(shins, p), track(thighs, p)), over, held.along, held.front),
    ),
    nod: -6,
    arm: held.arm,
    view: { width: 200 },
    gear: [...gear, held.gear],
    ...extra,
  })
}
/** A box or bench behind, at the height the thighs end up. */
export const boxBehind =
  (height: number, from = -44, to = -14): Gear =>
  () => ({ back: [block(from, to, height)] })
export const TO_BOX = { shin: 14, thigh: 88 } as const

/** From the front, for a stance whose width matters. */
export const wideSquat = (
  stance: number,
  { depth = 24, ...extra }: { depth?: number } & Partial<WideLift> = {},
) =>
  wide({
    works: LEGS,
    tempo: LOWERING_FIRST,
    hip: [0, [-51, -51 + depth]],
    depth: [1, 0.88],
    leg: {
      knee: [
        [stance * 0.66, stance * 1.02],
        [-27, -25.6],
      ],
      ankle: [stance, -4],
    },
    arm: { on: 'shoulder', hand: [14, -4], fold: 1, upperLength: 13, foreLength: 13 },
    view: { width: 190 },
    gear: [backBarFront],
    ...extra,
  })
const backBarFront: Gear = ({ hand, farHand }) => ({
  back: [longBar(point((hand.x + farHand.x) / 2, hand.y), 46)],
})

/** Both feet stay where they are and the body goes straight down between them. */
export const splitSquat = (arm: SideLift['arm'], gear: Gear[], extra: Extras = {}) =>
  side({
    works: LEGS,
    tempo: LOWERING_FIRST,
    legs: {
      hip: [
        [-3, -4],
        [-49, -30],
      ],
      ankle: [20, -4],
    },
    farLeg: { ankle: [-28, [-7, -9]], foot: [36, 50] },
    lean: [3, 5],
    arm,
    view: { width: 190 },
    gear,
    ...extra,
  })
/** One step out and back. The near leg goes forward, or the far one goes back. */
export const lunge = (
  way: 'forward' | 'back',
  arm: SideLift['arm'],
  gear: Gear[],
  extra: Extras = {},
) =>
  way === 'forward'
    ? splitSquat(arm, gear, {
        legs: {
          hip: [
            [-16, -12, -4],
            [-53.8, -50, -30],
          ],
          ankle: [
            [-17, 6, 20],
            [-4, -12, -4],
          ],
        },
        farLeg: {
          ankle: [
            [-15, -20, -28],
            [-5.2, -6, -9],
          ],
          foot: [0, 24, 50],
        },
        ...extra,
      })
    : splitSquat(arm, gear, {
        legs: {
          hip: [
            [16, 8, -4],
            [-53.8, -50, -30],
          ],
          ankle: [20, -4],
        },
        farLeg: {
          ankle: [
            [19, -8, -28],
            [-5.2, -12, -9],
          ],
          foot: [0, 30, 50],
        },
        ...extra,
      })
export const AT_SIDES = CARRIED.sides.arm

/** One foot on a box, the other rising to join it. */
export const stepUp = (arm: SideLift['arm'], gear: Gear[], extra: Extras = {}) =>
  side({
    works: LEGS,
    legs: {
      hip: [
        [-6, 2, 13.4],
        [-52, -56, -71.6],
      ],
      ankle: [12, -22],
    },
    farLeg: {
      ankle: [
        [-13, -12, 15],
        [-6, -12, -23.2],
      ],
      foot: [14, 40, 0],
    },
    lean: [16, 20, 2],
    arm,
    view: { width: 220 },
    gear: [() => ({ back: [block(2, 34, 18)] }), ...gear],
    ...extra,
  })

const ARM = LENGTH.upperArm + LENGTH.forearm - 0.3
/** Straight arms hanging to this x, whatever the trunk does. */
const hangingTo = (
  x: Track,
  shoulderAt: (p: number) => { x: number; y: number },
): SideLift['arm'] => ({
  hand: [
    x,
    curve((p) => {
      const shoulder = shoulderAt(p)
      return shoulder.y + Math.sqrt(ARM ** 2 - (track(x, p) - shoulder.x) ** 2)
    }),
  ],
})

/** From the floor or the knees to standing. Given where the joints are at the bottom. */
export const hinge = (
  {
    shin,
    thigh,
    lean,
    works,
    x = [5, 6.4],
    early = 1.5,
    foot = 0,
  }: {
    shin: number
    thigh: number
    lean: number
    works: readonly Muscle[]
    /** How far in front of the ankle the weight hangs, at the bottom and the top. */
    x?: readonly [number, number]
    /** Above 1 the knees open before the trunk. */
    early?: number
    /** How high the lifter stands. */
    foot?: number
  },
  gear: Gear[],
  extra: Extras = {},
) => {
  const legs = (p: number) => 1 - (1 - p) ** early
  const shins = curve((p) => shin + (2 - shin) * legs(p))
  const thighs = curve((p) => -thigh + (-3 + thigh) * legs(p))
  const leans = curve((p) => lean + (1 - lean) * p ** early)
  const shoulderAt = (p: number) =>
    step(hipOver([0, -4 - foot], track(shins, p), track(thighs, p)), track(leans, p), LENGTH.torso)
  return side({
    works,
    tempo: { out: 1.4, back: 1.6 },
    legs: { stand: [0, -4 - foot], shin: shins, thigh: thighs },
    lean: leans,
    arm: hangingTo(x, shoulderAt),
    view: { width: 200, centre: 4 },
    gear,
    ...extra,
  })
}
export const POSTERIOR = ['HAMSTRINGS', 'GLUTES'] as const
export const FLOOR_PULL = { shin: 15, thigh: 74, lean: 61 } as const
export const STIFF = { shin: 1, thigh: 26, lean: 82, early: 1, works: POSTERIOR } as const

/** The bar stays on the back and the hips travel back. */
export const goodMorning = (gear: Gear[] = [], extra: Extras = {}) =>
  side({
    works: ['HAMSTRINGS', 'GLUTES', 'LOWER_BACK'],
    tempo: LOWERING_FIRST,
    legs: { stand: [0, -4], shin: [3, 2], thigh: [-4, -38] },
    lean: [4, 78],
    arm: handsOnBackBar,
    view: { width: 200 },
    gear: [...gear, barOnBack],
    ...extra,
  })

/** Shoulders on the floor, the hips going up. */
export const bridge = (gear: Gear[] = [], extra: Extras = {}) =>
  side({
    works: ['GLUTES', 'HAMSTRINGS'],
    legs: { shoulder: [-26, -6.4], ankle: [30, -4] },
    lean: [-90, -117],
    look: [0, 20],
    nod: [0, 22],
    arm: { hand: [6, -2.6], fold: -1 },
    view: { width: 150, centre: 0 },
    gear: [mat(-42, 8), ...gear],
    ...extra,
  })

/** Up on the toes with the ball of the foot still, on a block this high. */
const heel = (height: number, x = 7) => {
  const foot = (p: number) => -20 + 56 * p
  const at = (p: number) => step(step(point(x, -height), foot(p) - 90, 7), foot(p), 3.8)
  return { x: curve((p) => at(p).x), y: curve((p) => at(p).y), foot: curve(foot) }
}
export const calfRaise = (arm: SideLift['arm'], gear: Gear[], extra: Extras = {}, height = 7) => {
  const rise = heel(height)
  return side({
    works: ['CALVES'],
    legs: { stand: [rise.x, rise.y], shin: 4, thigh: 3 },
    foot: rise.foot,
    lean: 1,
    arm,
    view: { width: 200 },
    gear: [() => ({ back: height > 4 ? [block(3, 22, height)] : [] }), ...gear],
    ...extra,
  })
}
export const seatedCalfRaise = (arm: SideLift['arm'], gear: Gear[], extra: Extras = {}) => {
  const rise = heel(5)
  return side({
    works: ['CALVES'],
    legs: { hip: [-24, -30], ankle: [rise.x, rise.y] },
    foot: rise.foot,
    lean: 2,
    arm,
    view: { width: 160, centre: -4 },
    gear: [
      () => ({
        back: [
          frame('M-26 -1V-20M-34 -1H-14'),
          block(3, 20, 5),
          pad(point(-34, -22.4), point(-16, -22.4)),
        ],
      }),
      ...gear,
    ],
    ...extra,
  })
}
export const onKnees: Gear = ({ knee }) => ({ front: [barbell(shift(knee, -5, -7.5))] })

const sissy = side({
  works: ['QUADS'],
  tempo: LOWERING_FIRST,
  legs: { stand: [0, [-4, -9]], shin: [3, 62], thigh: [-2, -28] },
  foot: [0, 42],
  lean: [0, -28],
  nod: [0, 14],
  arm: { on: 'trunk', hand: [24, 8], fold: 1, upperLength: 14, foreLength: 12 },
  farArm: {
    hand: [
      [24, 24],
      [-74, -60],
    ],
    fold: 1,
    upperLength: 18.6,
  },
  view: { width: 200 },
  gear: [
    () => ({ back: [frame('M27 -1V-104M17 -1H37')] }),
    ({ hand }) => ({ front: [barbell(hand, 8)] }),
  ],
})

/** Face down over a bench, the legs swinging up behind. */
const reverseHyper = side({
  works: ['HAMSTRINGS', 'GLUTES'],
  legs: { hip: [-10, -56], thigh: [186, 276], shin: [182, 272] },
  lean: 90,
  arm: { hand: [24, -42], fold: -1, upperLength: 14, foreLength: 13 },
  view: { width: 190, centre: -10 },
  gear: [
    () => ({
      back: [
        frame('M-4 -46L-12 -1M14 -46L24 -1M-18 -1H32M14 -44L24 -42'),
        pad(point(-10, -47.4), point(20, -47.4)),
      ],
    }),
    ({ ankle }) => ({ mid: [lever(point(-4, -46), ankle)], front: [roller(shift(ankle, 0, -2))] }),
  ],
})

const gluteHam = (bottom: number, gear: Gear[], extra: Extras = {}) =>
  side({
    works: ['HAMSTRINGS'],
    tempo: { out: 2.4, back: 1.2 },
    legs: { kneel: [-4, -36], thigh: [2, bottom], shin: -91 },
    foot: 0,
    lean: [2, bottom],
    arm: { on: 'trunk', hand: [25, 7], upperLength: 12, foreLength: 13 },
    view: { width: 190, centre: 6 },
    gear,
    ...extra,
  })

const legPress = (
  works: readonly Muscle[],
  extra: { press?: readonly [number, number]; flex?: boolean } = {},
) => {
  const rail = 45
  const hip = point(-10, -17)
  const at = (p: number) => {
    const along = track(extra.press ?? [48, 27], p)
    return step(step(hip, rail, along), rail - 90, 5)
  }
  const flex = (p: number) => (extra.flex ? -16 + 42 * p : 0)
  return side({
    works,
    tempo: extra.flex ? LIFTING_FIRST : LOWERING_FIRST,
    legs: { hip: [hip.x, hip.y], ankle: [curve((p) => at(p).x), curve((p) => at(p).y)] },
    foot: curve((p) => rail - 180 + flex(p)),
    lean: -48,
    nod: 14,
    arm: { hand: [-6, -15], fold: -1 },
    view: { width: 180, centre: 6 },
    gear: [
      ({ ankle, p }) => {
        const sole = step(ankle, rail, extra.flex ? 5.4 + 3 * p : 6.4)
        const plate = (along: number) => step(sole, rail - 90, along)
        return {
          back: [
            frame('M-6 -4L58 -68M58 -68V-1M-40 -1H64M-34 -1V-22M-10 -1V-10'),
            pad(point(-41, -39.5), point(-14.5, -10.6)),
            pad(point(-13, -9.4), point(0, -12)),
          ],
          mid: [lever(plate(-10), plate(15)), barbell(step(plate(1), rail, 9), 11)],
          front: [handle(point(-6, -15))],
        }
      },
    ],
  })
}

export const LOWER: Record<string, Demonstration> = {
  'barbell-squat': OWN['barbell-back-squat'],
  'barbell-full-squat': squat('back', { shin: 38, thigh: 112 }),
  'speed-squats': { ...OWN['barbell-back-squat'], tempo: { out: 1.1, back: 0.7 } },
  'narrow-stance-squats': squat('back'),
  'wide-stance-barbell-squat': wideSquat(19),
  'squat-with-plate-movers': wideSquat(17),
  'barbell-squat-to-a-bench': squat('back', { ...TO_BOX, gear: [boxBehind(20)] }),
  'box-squat': squat('back', { ...TO_BOX, gear: [boxBehind(20)] }),
  'speed-box-squat': squat('back', {
    ...TO_BOX,
    gear: [boxBehind(20)],
    tempo: { out: 1.3, back: 0.7 },
  }),
  'front-barbell-squat': squat('front', { shin: 36, thigh: 100 }),
  'front-barbell-squat-to-a-bench': squat('front', { shin: 24, thigh: 90, gear: [boxBehind(22)] }),
  'bodyweight-squat': squat('none', { shin: 32, thigh: 95 }),
  'dumbbell-squat': squat('sides', { shin: 32, thigh: 90 }),
  'dumbbell-squat-to-a-bench': squat('sides', { shin: 20, thigh: 86, gear: [boxBehind(21)] }),
  // The bar is behind the legs, so the arms hang back.
  'barbell-hack-squat': hinge(
    { shin: 32, thigh: 92, lean: 42, works: LEGS, x: [-10, -6], early: 1.1 },
    [bar()],
  ),
  'chair-squat': side({
    works: LEGS,
    tempo: LOWERING_FIRST,
    legs: {
      hip: [
        [-9, -13],
        [-50, -29],
      ],
      ankle: [12, -4],
    },
    lean: [-2, -4],
    arm: handsOnBackBar,
    view: { width: 200 },
    gear: [() => ({ back: [frame('M-22 -1V-112M-34 -1H-10')] }), barOnBack],
  }),
  'kneeling-squat': side({
    works: ['GLUTES', 'QUADS'],
    tempo: LOWERING_FIRST,
    legs: { kneel: [6, -4], thigh: [-2, -66], shin: -99 },
    foot: 62,
    lean: [3, 30],
    arm: handsOnBackBar,
    view: { width: 170 },
    gear: [mat(-26, 16), barOnBack],
  }),
  'lying-machine-squat': side({
    works: LEGS,
    tempo: LOWERING_FIRST,
    legs: {
      hip: [
        [-6, 9],
        [-20, -17],
      ],
      ankle: [42, -34],
    },
    foot: -90,
    lean: -79,
    arm: { on: 'trunk', hand: [31, 10], fold: 1, upperLength: 13, foreLength: 12 },
    view: { width: 180, centre: 2 },
    gear: [
      ({ hip, shoulder, hand }) => ({
        back: [
          frame('M-62 -18L40 -2M46 -48V-1M-62 -18V-1M-70 -1H54'),
          beam(onTrunk(hip, -79, -2, -8), onTrunk(hip, -79, 40, -8)),
          pad(point(49, -46), point(49, -24), 3),
        ],
        mid: [beam(shift(shoulder, -3.4, -5), shift(shoulder, -3.4, -11))],
        front: [handle(hand)],
      }),
    ],
  }),
  'narrow-stance-hack-squats': { ...OWN['hack-squat'], works: LEGS },
  'narrow-stance-leg-press': OWN['leg-press'],
  'one-leg-barbell-squat': splitSquat(
    handsOnBackBar,
    [
      () => ({
        back: [frame('M-46 -1V-18M-26 -1V-18'), pad(point(-48, -19.4), point(-24, -19.4))],
      }),
      barOnBack,
    ],
    {
      legs: {
        hip: [
          [-1, -8],
          [-51, -30],
        ],
        ankle: [12, -4],
      },
      farLeg: { ankle: [-34, -26], foot: 172 },
      lean: [4, 20],
    },
  ),
  'plie-dumbbell-squat': wideSquat(19, {
    works: ['QUADS', 'GLUTES', 'ADDUCTORS'],
    arm: { on: 'shoulder', hand: [-8.6, 34], fold: -1 },
    gear: [({ hand }) => ({ front: [dumbbell(point(0, hand.y + 6), 90)] })],
  }),

  'barbell-lunge': lunge('forward', handsOnBackBar, [barOnBack]),
  'barbell-walking-lunge': lunge('forward', handsOnBackBar, [barOnBack]),
  'dumbbell-lunges': lunge('forward', AT_SIDES, [hangingDumbbells]),
  'dumbbell-rear-lunge': lunge('back', AT_SIDES, [hangingDumbbells]),
  'elevated-back-lunge': lunge(
    'back',
    handsOnBackBar,
    [() => ({ back: [block(8, 36, 6)] }), barOnBack],
    {
      legs: {
        hip: [
          [16, 8, -3],
          [-59.8, -56, -33],
        ],
        ankle: [20, -10],
      },
      farLeg: {
        ankle: [
          [19, -8, -28],
          [-11.2, -16, -9],
        ],
        foot: [0, 30, 50],
      },
      view: { width: 210 },
    },
  ),
  'split-squat-with-dumbbells': OWN['bulgarian-split-squat'],
  'barbell-step-ups': stepUp(handsOnBackBar, [barOnBack]),
  'dumbbell-step-ups': stepUp(AT_SIDES, [hangingDumbbells]),
  // The weight goes over one bent leg while the other stays straight.
  'barbell-side-split-squat': wide({
    works: LEGS,
    tempo: LOWERING_FIRST,
    hip: [
      [0, 13],
      [-49, -31],
    ],
    lean: [0, 8],
    depth: [1, 0.92],
    leg: {
      knee: [
        [12, 25],
        [-26.4, -27],
      ],
      ankle: [21, -4],
    },
    otherLeg: {
      knee: [
        [12, 7],
        [-26.4, -17.6],
      ],
      ankle: [[21, 24], -4],
    },
    arm: { on: 'shoulder', hand: [14, -4], fold: 1, upperLength: 13, foreLength: 13 },
    rests: 'leg',
    view: { width: 200, centre: 4 },
    gear: [
      ({ hand, farHand, lean }) => ({
        back: [longBar(point((hand.x + farHand.x) / 2, (hand.y + farHand.y) / 2), 46, lean)],
      }),
    ],
  }),

  'barbell-glute-bridge': bridge([({ hip }) => ({ front: [barbell(shift(hip, -2, -9))] })], {
    arm: { on: 'trunk', hand: [-1, 9], fold: -1, upperLength: 17, foreLength: 16 },
  }),
  'single-leg-glute-bridge': bridge([], {
    farLeg: { thigh: [34, 46], shin: [30, 48] },
  }),
  'cable-deadlifts': hinge({ ...FLOOR_PULL, works: ['HAMSTRINGS', 'GLUTES', 'BACK'], x: [8, 7] }, [
    ({ hand }) => ({
      back: [block(-10, 26, 3)],
      mid: [cable(point(10, -3), hand)],
      front: [handle(hand)],
    }),
  ]),
  'leverage-deadlift': hinge(
    { shin: 22, thigh: 80, lean: 46, works: ['HAMSTRINGS', 'GLUTES', 'QUADS'], x: [4, 4] },
    [levered(point(-66, -10), 'M-66 -1V-10M-74 -1H-50')],
    { view: { width: 200, centre: -10 } },
  ),
  'one-arm-side-deadlift': hinge(
    { shin: 32, thigh: 88, lean: 38, works: LEGS, x: [4, 4], early: 1.1 },
    [({ hand }) => ({ front: [longBar(hand, 46, 0, 12.8)] })],
    { view: { width: 210, centre: 4 }, farArm: { upper: 150, fore: 130 } },
  ),
  'sumo-deadlift': wide({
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
    view: { width: 180 },
    gear: [({ hand }) => ({ front: [longBar(point(0, hand.y), 46, 0, 12.8)] })],
  }),
  'stiff-legged-barbell-deadlift': hinge({ ...STIFF, x: [7, 6.4] }, [bar()], {
    tempo: { out: 1.2, back: 1.8 },
  }),
  'stiff-legged-dumbbell-deadlift': hinge({ ...STIFF, x: [7, 6.4] }, [
    ({ hand, farHand }) => ({ far: [dumbbellEnd(farHand)], front: [dumbbellEnd(hand)] }),
  ]),
  'good-morning': goodMorning(),
  'good-morning-off-pins': goodMorning([
    () => ({ back: [frame('M34 -1V-100M22 -66H46M24 -1H44')] }),
  ]),
  'hanging-bar-good-morning': goodMorning(
    [
      ({ shoulder, lean }) => ({
        back: [
          frame('M-20 -116H44M34 -1V-116M24 -1H44'),
          lever(point(24, -116), step(shoulder, lean - 78, 5.4)),
        ],
      }),
    ],
    { view: { width: 210 } },
  ),
  // The cable runs between the legs from behind, and the hips drive it forward.
  'pull-through': side({
    works: ['GLUTES', 'HAMSTRINGS'],
    legs: { stand: [0, -4], shin: [8, 2], thigh: [-48, -2] },
    lean: [66, 0],
    arm: {
      hand: [
        [-9, 1, 9],
        [-30, -43, -50],
      ],
      fold: 1,
    },
    view: { width: 200, centre: -14 },
    gear: [cableFrom(-64, -8)],
  }),
  'reverse-hyperextension': reverseHyper,

  'leg-extensions': OWN['leg-extension'],
  'single-leg-leg-extension': side({
    works: ['QUADS'],
    legs: { hip: [-12, -38], thigh: 92, shin: [190, 94] },
    farLeg: { thigh: 92, shin: 186 },
    lean: -12,
    arm: { hand: [-7, -35], fold: 1 },
    view: { width: 160, centre: 0 },
    gear: [
      ({ knee, ankle, hand }) => ({
        back: [
          frame('M-6 -1V-28M-26 -1H22M12.8 -39V-1'),
          pad(point(-20, -30.4), point(6, -30.4)),
          pad(point(-20, -38), point(-27, -70)),
        ],
        far: [lever(knee, ankle)],
        mid: [roller(shift(step(ankle, 0, 0), 0, -5))],
        front: [handle(hand)],
      }),
    ],
  }),
  'weighted-sissy-squat': sissy,

  'lying-leg-curls': OWN_HINGES['lying-leg-curl'],
  'glute-ham-raise': gluteHam(108, [
    () => ({
      back: [
        frame('M0 -28V-1M-30 -1V-44M-38 -1H14'),
        pad(point(-2, -28.6), point(8, -30), 7),
        roller(point(-27, -43)),
        roller(point(-27, -29)),
      ],
    }),
  ]),
  'natural-glute-ham-raise': gluteHam(84, [
    () => ({
      back: [
        frame('M-22 -1V-28M4 -1V-28M-30 -1H12'),
        pad(point(-26, -30), point(4, -30)),
        roller(point(-25, -43)),
      ],
    }),
  ]),
  'standing-leg-curl': side({
    works: ['HAMSTRINGS'],
    legs: { hip: [-4, -52], thigh: 182, shin: [184, 286] },
    farLeg: { ankle: [0, -4] },
    lean: 18,
    arm: { hand: [26, -62], fold: 1 },
    view: { width: 180, centre: 4 },
    gear: [
      ({ knee, ankle, hand }) => ({
        back: [frame('M30 -1V-66L26 -62M18 -1H42M30 -40H8'), pad(point(3, -44), point(3, -34))],
        mid: [lever(knee, ankle)],
        front: [roller(shift(ankle, -1, 2)), handle(hand)],
      }),
    ],
  }),

  'standing-calf-raises': OWN['standing-calf-raise'],
  'standing-barbell-calf-raise': calfRaise(handsOnBackBar, [barOnBack], {}, 5),
  'rocking-standing-calf-raise': side({
    works: ['CALVES'],
    legs: {
      stand: [
        curve((p) => heel(0).x[Math.round(p * 12)] ?? 0),
        curve((p) => -3.8 - 4 * Math.max(0, p - 0.3) * 1.3),
      ],
      shin: 3,
      thigh: 2,
    },
    foot: [-18, 0, 30],
    lean: 1,
    arm: handsOnBackBar,
    view: { width: 200 },
    gear: [barOnBack],
  }),
  'calf-raise-on-a-dumbbell': calfRaise(
    { hand: [28, -70], fold: 1 },
    [
      () => ({
        back: [frame('M30 -1V-100M20 -1H40')],
        front: [dumbbellEnd(point(10, -4.6)), handle(point(28, -70))],
      }),
    ],
    {},
    9,
  ),
  'barbell-seated-calf-raise': seatedCalfRaise({ hand: [-4, -40], fold: 1 }, [onKnees]),
  'dumbbell-seated-one-leg-calf-raise': seatedCalfRaise(
    { hand: [-6, -40], fold: 1 },
    [({ knee }) => ({ front: [dumbbellEnd(shift(knee, -5, -8))] })],
    { farLeg: { ankle: [-14, -4] } },
  ),
  'calf-press-on-the-leg-press-machine': legPress(['CALVES'], { press: [44.5, 49], flex: true }),
  'calf-press': side({
    works: ['CALVES'],
    legs: {
      hip: [-18, -32],
      ankle: [
        [26, 29],
        [-17, -16],
      ],
    },
    foot: [-76, -40],
    lean: -6,
    arm: { hand: [-12, -34], fold: 1 },
    view: { width: 170, centre: 6 },
    gear: [
      ({ ankle, p }) => ({
        back: [
          frame('M-18 -1V-22M-30 -1H46M46 -1V-20'),
          pad(point(-28, -24.4), point(-6, -24.4)),
          pad(point(-26.6, -32), point(-29.8, -64)),
        ],
        mid: [
          lever(point(46, -4), shift(ankle, 6 + 2 * p, -8)),
          pad(point(-1, 9), point(3, -9), 3, shift(ankle, 6 + 2.6 * p, -1)),
        ],
        front: [handle(point(-12, -34))],
      }),
    ],
  }),
}
