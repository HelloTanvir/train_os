import type { Muscle } from '@/lib/validation/domain'
import {
  LENGTH,
  between,
  blend,
  elbow,
  knee,
  onTrunk,
  point,
  shift,
  sideView,
  step,
  type Part,
  type Point,
} from '../body'
import { type Demonstration, LIFTING_FIRST, LOWERING_FIRST } from '../draw'
import { barbell, cable, dumbbellEnd, frame, handle, lever, pad } from '../gear'

interface Bench {
  hip: Point
  /** How far the back pad leans: -90 is flat. */
  lean: number
  feet: { knee: Point; ankle: Point }
  furniture: Part[]
}

/** The back pad, just behind a lifter with this hip and lean. */
const backrest = (hip: Point, lean: number, top = 40) =>
  pad(onTrunk(hip, lean, -2, -8.2), onTrunk(hip, lean, top, -8.2))

const FLAT: Bench = {
  hip: point(28.4, -31.5),
  lean: -92,
  feet: { knee: point(52, -28.6), ankle: point(46, -4) },
  furniture: [frame('M-14 -1V-22M30 -1V-22'), pad(point(-16, -24.2), point(36, -24.2))],
}

const INCLINE_HIP = point(8, -28)
const INCLINE_LEAN = -52
const INCLINE: Bench = {
  hip: INCLINE_HIP,
  lean: INCLINE_LEAN,
  feet: { knee: point(32, -29), ankle: point(33, -4) },
  furniture: [
    frame('M6 -1V-18M-18 -1V-30M-24 -1H14'),
    pad(point(3, -20.4), point(18, -20.4)),
    backrest(INCLINE_HIP, INCLINE_LEAN),
  ],
}

/** A press on a bench. The hand goes from over the shoulder to a point on the chest and back. */
function benchPress(
  bench: Bench,
  {
    works,
    touch,
    weight,
    rack = [],
    view,
  }: {
    works: Muscle[]
    /** Where on the trunk the hand comes down to. */
    touch: { along: number; front: number }
    weight: (hand: Point) => Part
    rack?: Part[]
    view: Demonstration['view']
  },
): Demonstration {
  const { hip, lean, feet, furniture } = bench
  const shoulder = step(hip, lean, LENGTH.torso)
  const top = shift(shoulder, 1.5, -35)
  const bottom = onTrunk(hip, lean, touch.along, touch.front)
  return {
    works,
    tempo: LOWERING_FIRST,
    view,
    scene(p) {
      const hand = blend(top, bottom, p)
      const body = sideView(
        {
          ...feet,
          hip,
          shoulder,
          head: step(shoulder, lean + 4, LENGTH.head),
          gaze: lean + 2,
          hand,
          // The elbows come out to the side on the way down, so the upper arm looks shorter.
          elbow: elbow(
            shoulder,
            hand,
            1,
            between(LENGTH.upperArm, 12, Math.sqrt(p)),
            between(17, 16.4, p),
          ),
        },
        works,
      )
      return [
        ...rack,
        ...furniture,
        ...body.far,
        weight(shift(hand, 2.6, -1.2)),
        ...body.near,
        ...body.arm,
        weight(hand),
      ]
    },
  }
}

const WIDE_BENCH = { width: 160, centre: 14 }
const INCLINE_VIEW = { width: 170, centre: 6 }
const bar =
  (radius?: number) =>
  (hand: Point): Part =>
    barbell(hand, radius)

/** Seated against an upright pad, pressing overhead or forward. */
const SEAT = { hip: point(-8, -29), knee: point(16.6, -29), ankle: point(16, -4) }
const seat = [frame('M-8 -1V-20M-20 -1H12'), pad(point(-14, -21.2), point(6, -21.2))]

const barbellOverheadPress: Demonstration = {
  works: ['FRONT_DELT'],
  tempo: LIFTING_FIRST,
  view: { width: 240 },
  scene(p, works) {
    const ankle = point(0, -4)
    const hip = point(1.5, -53.9)
    const shoulder = shift(hip, 0, -LENGTH.torso)
    // The bar goes straight up past the face, then finishes over the middle of the foot.
    const hand = point(between(9.6, 4, p ** 3), between(-84, -118, p))
    const clear = -3 * Math.sin(Math.PI * Math.min(1, p * 1.25))
    const body = sideView(
      {
        ankle,
        knee: knee(hip, ankle),
        hip,
        shoulder,
        head: shift(shoulder, between(1, 2, p) + clear, -10.4),
        gaze: clear * 3,
        hand,
        elbow: elbow(shoulder, hand, 1, 18 - 6.5 * Math.sin(Math.PI * p)),
      },
      works,
    )
    return [...body.far, ...body.near, ...body.arm, barbell(hand)]
  },
}

/** Seated overhead press, the elbows out to the side at the bottom. */
function seatedPress(gear: (hand: Point) => { behind: Part[]; front: Part[] }): Demonstration {
  return {
    works: ['FRONT_DELT'],
    tempo: LIFTING_FIRST,
    view: { width: 190 },
    scene(p, works) {
      const lean = -5
      const shoulder = step(SEAT.hip, lean, LENGTH.torso)
      const hand = blend(shift(shoulder, 7, -10), shift(shoulder, 3, -35), p)
      const body = sideView(
        {
          ...SEAT,
          shoulder,
          head: step(shoulder, 0, LENGTH.head),
          hand,
          elbow: elbow(
            shoulder,
            hand,
            1,
            between(12, LENGTH.upperArm, p ** 2),
            between(16.4, 17, p),
          ),
        },
        works,
      )
      const { behind, front } = gear(hand)
      return [
        ...seat,
        backrest(SEAT.hip, lean, 34),
        ...behind,
        ...body.far,
        ...body.near,
        ...body.arm,
        ...front,
      ]
    },
  }
}

const machineChestPress: Demonstration = {
  works: ['CHEST'],
  tempo: LIFTING_FIRST,
  view: { width: 180, centre: 8 },
  scene(p, works) {
    const lean = -8
    const shoulder = step(SEAT.hip, lean, LENGTH.torso)
    // The handle hangs from a pivot above, so it swings in a shallow arc.
    const pivot = point(6, -104)
    const hand = step(pivot, between(184, 163.4, p), 55.5)
    const body = sideView(
      {
        ...SEAT,
        shoulder,
        head: step(shoulder, 0, LENGTH.head),
        hand,
        elbow: elbow(shoulder, hand, 1, between(12, LENGTH.upperArm, p), between(16, 17, p)),
      },
      works,
    )
    return [
      ...seat,
      frame('M-28 -1V-104H6M-36 -1H-12'),
      backrest(SEAT.hip, lean, 38),
      ...body.far,
      lever(pivot, hand),
      ...body.near,
      ...body.arm,
      handle(hand),
    ]
  },
}

const weightedDip: Demonstration = {
  works: ['CHEST', 'TRICEPS'],
  tempo: LOWERING_FIRST,
  view: { width: 200, centre: -2 },
  scene(p, works) {
    const hand = point(4, -66)
    const shoulder = blend(point(7, -101), point(13, -80), p)
    const lean = between(20, 30, p)
    const hip = step(shoulder, lean + 180, LENGTH.torso)
    const kneeAt = step(hip, 184, LENGTH.thigh)
    const ankle = step(kneeAt, 256, LENGTH.shin)
    const plate = shift(hip, 9, 22)
    const body = sideView(
      {
        ankle,
        foot: 84,
        knee: kneeAt,
        hip,
        shoulder,
        head: step(shoulder, lean * 0.6, LENGTH.head),
        gaze: 12,
        hand,
        elbow: elbow(shoulder, hand, -1),
      },
      works,
    )
    return [
      frame('M-34 -1V-64H22M22 -64V-1M-42 -1H34'),
      ...body.far,
      ...body.near,
      cable(shift(hip, 3, -3), plate),
      barbell(plate, 8),
      ...body.arm,
    ]
  },
}

export const PRESSES = {
  'barbell-bench-press': benchPress(FLAT, {
    works: ['CHEST'],
    touch: { along: 19, front: 9.6 },
    weight: bar(),
    rack: [frame('M-30 -1V-70M-30 -62h5')],
    view: WIDE_BENCH,
  }),
  'barbell-overhead-press': barbellOverheadPress,
  'dumbbell-bench-press': benchPress(FLAT, {
    works: ['CHEST'],
    touch: { along: 21, front: 7.4 },
    weight: dumbbellEnd,
    view: WIDE_BENCH,
  }),
  'incline-barbell-press': benchPress(INCLINE, {
    works: ['CHEST'],
    touch: { along: 25, front: 10 },
    weight: bar(),
    rack: [frame('M-40 -1V-84M-40 -76h5')],
    view: INCLINE_VIEW,
  }),
  'incline-dumbbell-press': benchPress(INCLINE, {
    works: ['CHEST'],
    touch: { along: 24, front: 8 },
    weight: dumbbellEnd,
    view: INCLINE_VIEW,
  }),
  'machine-chest-press': machineChestPress,
  'machine-shoulder-press': seatedPress((hand) => ({
    behind: [frame('M-28 -1V-74M-36 -1H-12')],
    front: [lever(point(-28, -74), hand), handle(hand)],
  })),
  'seated-dumbbell-shoulder-press': seatedPress((hand) => ({
    behind: [dumbbellEnd(shift(hand, 2.6, -1.2))],
    front: [dumbbellEnd(hand)],
  })),
  'weighted-dip': weightedDip,
}
