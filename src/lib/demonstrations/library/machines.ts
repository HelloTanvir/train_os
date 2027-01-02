import { point } from '../body'
import type { Demonstration } from '../draw'
import { block, frame, handle, lever, pad, roller, solid, cable } from '../gear'
import { RUN, WALK, foot, passing, swings } from '../gait'
import { side, wide, type Gear, type SideLift } from '../pose'
import { chair } from '../setups'
import { SITTING } from './presses'
import { LEGS } from './legs'
import { running } from './jumps'

const around = (value: (angle: number) => number, late = 0): number[] =>
  Array.from({ length: 13 }, (_, index) => value((index / 12 + late) * 2 * Math.PI))
/** A foot going round on a pedal, clockwise, its heel dropping as it pushes. */
const pedalling = (x: number, y: number, radius: number, late = 0) => ({
  ankle: [
    around((angle) => x - 7 + radius * Math.sin(angle), late),
    around((angle) => y - 4 - radius * Math.cos(angle), late),
  ] as const,
  foot: around((angle) => 12 - 10 * Math.sin(angle), late),
})
const cranks =
  (x: number, y: number, radius: number): Gear =>
  ({ p }) => {
    const crank = (turn: number) =>
      solid(
        `M-1.4 0L-1 ${-radius}H1L1.4 0ZM-5 ${-radius - 1}H5V${-radius + 1}H-5Z`,
        point(x, y),
        turn,
      )
    return { far: [crank(p * 360 + 180)], mid: [crank(p * 360)] }
  }
const cycling = (
  hip: readonly [number, number],
  crank: readonly [number, number],
  lean: number,
  arm: SideLift['arm'],
  gear: Gear[],
) => {
  const near = pedalling(crank[0], crank[1], 9)
  return side({
    works: LEGS,
    cycle: 1.1,
    legs: { hip, ...near },
    foot: near.foot,
    farLeg: pedalling(crank[0], crank[1], 9, 0.5),
    lean,
    arm,
    view: { width: 190, centre: 8 },
    gear: [...gear, cranks(...crank, 9)],
  })
}
const WHEEL =
  'M0 -20A20 20 0 1 1 0 20A20 20 0 1 1 0 -20ZM0 -18A18 18 0 1 0 0 18A18 18 0 1 0 0 -18ZM-.5 -18H.5V18H-.5ZM-18 -.5V.5H18V-.5Z'

const DECK = 7
const treadmill: Gear = () => ({
  back: [block(-50, 40, DECK), frame('M42 -7L36 -66H24M36 -60L42 -70')],
})
const onDeck = (
  path: typeof RUN,
  cycle: number,
  size: { reach?: number; lift?: number },
  lean = 8,
) => {
  const raised = { ...path, y: path.y.map((y) => y - DECK) }
  const near = foot(path, 0, size)
  const lifted = (late: number) => {
    const step = foot(path, late, size)
    return {
      foot: step.foot,
      ankle: [step.ankle[0], (step.ankle[1] as readonly number[]).map((y) => y - DECK)] as const,
    }
  }
  return running(raised, cycle, {
    legs: { hip: [0, -57.6], ...lifted(0) },
    foot: near.foot,
    farLeg: lifted(0.5),
    lean,
    view: { width: 220 },
    gear: [treadmill],
  })
}

/** A foot on a step that sinks under it, and the next one up. */
const climb = (x: number, deep: number, late = 0) => ({
  ankle: [
    around((angle) => x + 3 * Math.sin(angle), late),
    around((angle) => -18 - deep * Math.cos(angle), late),
  ] as const,
  foot: 0,
})
const climbing = (deep: number, gear: Gear[]) =>
  side({
    works: LEGS,
    cycle: 1.7,
    legs: { hip: [-3, -56.5], ...climb(6, deep) },
    foot: 0,
    farLeg: climb(8, deep, 0.5),
    lean: 12,
    arm: { hand: [27, -72], fold: 1 },
    view: { width: 220, centre: 6 },
    gear,
  })

/** Knees against pads, from the front. */
const knees = (from: number, to: number, works: 'ADDUCTORS' | 'ABDUCTORS', outside: boolean) =>
  wide({
    works: [works],
    ...SITTING,
    leg: {
      knee: [
        [from, to],
        [-30.4, -30.4],
      ],
      ankle: [
        [from * 0.9, to * 0.9],
        [-6, -6],
      ],
    },
    arm: { on: 'shoulder', hand: [5, 29], fold: 1, upperLength: 17, foreLength: 14 },
    view: { width: 170 },
    gear: [
      () => ({ back: [frame('M0 -1V-92M-18 -1H18'), pad(point(0, -40), point(0, -84), 16)] }),
      ({ knee, farKnee }) => {
        const beside = outside ? 5 : -5
        return {
          front: [
            pad(point(0, -6), point(0, 5), 4, point(knee.x + beside, knee.y)),
            pad(point(0, -6), point(0, 5), 4, point(farKnee.x - beside, farKnee.y)),
          ],
        }
      },
    ],
  })

export const MACHINES: Record<string, Demonstration> = {
  bicycling: cycling([-14, -62], [2, -20], 36, { hand: [32, -64], fold: 1 }, [
    () => ({
      back: [
        frame(
          'M2 -20L-10 -58M2 -20L26 -58L-7 -50M26 -58L40 -21M-36 -21L2 -20M-36 -21L-7 -50M26 -58L32 -62',
        ),
        pad(point(-20, -59), point(-8, -59), 3),
      ],
    }),
    ({ p }) => ({
      back: [solid(WHEEL, point(-36, -21), 360 * p), solid(WHEEL, point(42, -21), 360 * p)],
    }),
    passing(RUN),
  ]),
  'bicycling-stationary': cycling([-14, -62], [2, -20], 24, { hand: [28, -72], fold: 1 }, [
    () => ({
      back: [
        frame('M-26 -1H38M-12 -1V-57M2 -20L-12 -24M2 -20L28 -24M26 -1V-72H31'),
        pad(point(-20, -59), point(-8, -59), 3),
      ],
    }),
  ]),
  'recumbent-bike': cycling([-26, -25], [20, -24], -14, { hand: [-10, -32], fold: 1 }, [
    () => ({
      back: [
        frame('M-44 -1H44M-26 -1V-16M20 -24V-1M36 -1V-66H26'),
        pad(point(-34, -17.4), point(-16, -17.4)),
        pad(point(-35, -22), point(-44, -54)),
      ],
    }),
  ]),
  'walking-treadmill': onDeck(WALK, 1.2, {}, 3),
  'jogging-treadmill': onDeck(RUN, 1, { reach: 0.8, lift: 0.75 }, 6),
  'running-treadmill': onDeck(RUN, 0.8, {}, 9),
  stairmaster: climbing(8, [
    ({ ankle, farAnkle }) => ({
      back: [frame('M34 -1L28 -78M-20 -1H42')],
      far: [lever(point(32, farAnkle.y + 8), point(farAnkle.x - 6, farAnkle.y + 5))],
      mid: [lever(point(32, ankle.y + 8), point(ankle.x - 6, ankle.y + 5))],
    }),
  ]),
  'step-mill': climbing(9, [
    () => ({ back: [solid('M-16 -1V-9H2V-23H18V-37H34V-1Z'), frame('M34 -37L28 -78')] }),
  ]),
  // The feet never leave the pedals, and each arm moves with the other side's leg.
  'elliptical-trainer': side({
    works: LEGS,
    cycle: 1.4,
    legs: { hip: [-2, -58], ...gliding(0) },
    foot: gliding(0).foot,
    farLeg: gliding(0.5),
    lean: 5,
    arm: { hand: [swings(14, 32, 0.5), -76], fold: 1 },
    farArm: { hand: [swings(14, 32), -77], fold: 1 },
    view: { width: 220, centre: 4 },
    gear: [
      ({ ankle, farAnkle, hand, farHand }) => ({
        back: [solid('M36 -1A15 15 0 1 1 64 -1Z'), frame('M-34 -1H62M44 -16V-88')],
        far: [
          lever(point(44, -12), point(farAnkle.x - 8, farAnkle.y + 5)),
          lever(point(40, -46), farHand),
        ],
        mid: [lever(point(44, -12), point(ankle.x - 8, ankle.y + 5))],
        front: [lever(point(40, -46), hand), handle(hand)],
      }),
    ],
  }),
  // Legs, then back, then arms; the way back is the other way round.
  'rowing-stationary': side({
    works: ['QUADS', 'BACK', 'GLUTES'],
    legs: {
      hip: [[6, -16, -22, -22], -17],
      ankle: [25, -12],
    },
    foot: -50,
    lean: [30, 24, -8, -14],
    arm: {
      on: 'shoulder',
      hand: [
        [32, 32, 31, 8],
        [13, 13, 14, 17],
      ],
    },
    tempo: { out: 1.1, back: 1.7 },
    view: { width: 210, centre: 20 },
    gear: [
      ({ hip, hand }) => ({
        back: [
          frame('M-44 -6H44M-40 -6V-1M30 -6V-1'),
          solid('M46 -1A18 18 0 1 1 82 -1Z'),
          cable(point(56, -28), hand),
          frame('M27 -6L34 -20'),
        ],
        mid: [pad(point(-7, 8.6), point(6, 8.6), 3.6, hip)],
        front: [handle(hand)],
      }),
    ],
  }),
  'thigh-abductor': knees(8, 25, 'ABDUCTORS', true),
  'thigh-adductor': knees(25, 8, 'ADDUCTORS', false),
  'seated-band-hamstring-curl': side({
    works: ['HAMSTRINGS'],
    legs: { hip: [-16, -29], thigh: 90, shin: [124, 190] },
    lean: -8,
    arm: { hand: [-14, -26], fold: 1 },
    view: { width: 190, centre: 14 },
    gear: [
      chair(-8, 2),
      ({ ankle }) => ({
        back: [frame('M66 -1V-60M56 -1H76')],
        mid: [cable(point(66, -12), ankle), roller(ankle)],
      }),
    ],
  }),
}
function gliding(late: number) {
  return {
    ankle: [
      around((angle) => 2 + 15 * Math.cos(angle), late),
      around((angle) => -15 - 5 * Math.sin(-angle), late),
    ] as const,
    foot: around((angle) => 8 + 10 * Math.sin(angle), late),
  }
}
