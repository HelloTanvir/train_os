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
import { barbell, dumbbellEnd, frame, handle, lever, pad, roller } from '../gear'

const ANKLE = point(0, -4)
const ARM = LENGTH.upperArm + LENGTH.forearm - 0.2

/** Straight arms, with the weight hanging at this x. */
function hanging(shoulder: Point, x: number) {
  const hand = point(x, shoulder.y + Math.sqrt(ARM ** 2 - (x - shoulder.x) ** 2))
  return { hand, elbow: blend(shoulder, hand, LENGTH.upperArm / ARM) }
}

const conventionalDeadlift: Demonstration = {
  works: ['BACK', 'GLUTES', 'HAMSTRINGS'],
  tempo: { out: 1.4, back: 1.6 },
  view: { width: 200, centre: 4 },
  scene(p, works) {
    // The knees open first and the trunk follows once the bar is past them.
    const legs = 1 - (1 - p) ** 1.5
    const trunk = p ** 1.5
    const kneeAt = step(ANKLE, between(15, 2, legs), LENGTH.shin)
    const hip = step(kneeAt, -between(74, 3, legs), LENGTH.thigh)
    const lean = between(61, 1, trunk)
    const shoulder = step(hip, lean, LENGTH.torso)
    const { hand, elbow: elbowAt } = hanging(shoulder, between(4.6, 6.4, p))
    const body = sideView(
      {
        ankle: ANKLE,
        knee: kneeAt,
        hip,
        shoulder,
        head: step(shoulder, lean * 0.9 + 4, LENGTH.head),
        gaze: lean * 0.7,
        hand,
        elbow: elbowAt,
      },
      works,
    )
    return [...body.far, ...body.near, barbell(hand), ...body.arm]
  },
}

function romanian(weight: (hand: Point) => Part, extraDepth: number): Demonstration {
  return {
    works: ['HAMSTRINGS', 'GLUTES'],
    tempo: LOWERING_FIRST,
    view: { width: 200 },
    scene(p, works) {
      // Soft knees that hardly change, shins near vertical, and the hips going back.
      const kneeAt = step(ANKLE, between(6, 1, p), LENGTH.shin)
      const hip = step(kneeAt, -between(8, 37, p), LENGTH.thigh)
      const lean = between(3, 72 + extraDepth, p)
      const shoulder = step(hip, lean, LENGTH.torso)
      const { hand, elbow: elbowAt } = hanging(shoulder, between(7, 6.4, p))
      const body = sideView(
        {
          ankle: ANKLE,
          knee: kneeAt,
          hip,
          shoulder,
          head: step(shoulder, lean * 0.92 + 4, LENGTH.head),
          gaze: lean * 0.85,
          hand,
          elbow: elbowAt,
        },
        works,
      )
      return [...body.far, ...body.near, ...body.arm, weight(hand)]
    },
  }
}

const hipThrust: Demonstration = {
  works: ['GLUTES'],
  tempo: LIFTING_FIRST,
  view: { width: 160, centre: 4 },
  scene(p, works) {
    // The trunk pivots on the edge of the bench, just under the shoulder blades.
    const lean = -between(46, 91, p)
    const shoulder = blend(point(-23, -31), point(-25, -29.4), p)
    const hip = step(shoulder, lean + 180, LENGTH.torso)
    const ankle = point(29, -4)
    const bar = onTrunk(hip, lean, 1, 8.4)
    const hand = shift(bar, -1, 0)
    const body = sideView(
      {
        ankle,
        knee: knee(hip, ankle),
        hip,
        shoulder,
        head: step(shoulder, between(-24, -58, p), LENGTH.head),
        gaze: between(-4, -34, p),
        hand,
        elbow: elbow(shoulder, hand, -1, 17, 16),
      },
      works,
    )
    return [
      frame('M-42 -1V-18M-22 -1V-18'),
      pad(point(-46, -20), point(-19, -20), 5),
      ...body.far,
      ...body.near,
      ...body.arm,
      barbell(bar),
    ]
  },
}

const backExtension: Demonstration = {
  works: ['GLUTES', 'HAMSTRINGS'],
  tempo: LOWERING_FIRST,
  view: { width: 170, centre: 4 },
  scene(p, works) {
    const legs = 45
    const ankle = point(-28, -12)
    const kneeAt = step(ankle, legs - 3, LENGTH.shin)
    const hip = step(kneeAt, legs + 3, LENGTH.thigh)
    // Stops in line with the legs, never past them.
    const lean = between(legs + 2, 142, p)
    const shoulder = step(hip, lean, LENGTH.torso)
    const hand = onTrunk(hip, lean, 26, 6)
    const body = sideView(
      {
        ankle,
        foot: legs,
        knee: kneeAt,
        hip,
        shoulder,
        head: step(shoulder, lean + 12, LENGTH.head),
        gaze: lean + 14,
        hand,
        elbow: elbow(shoulder, hand, 1, 12, 13),
      },
      works,
    )
    return [
      frame('M-36 -4L10 -34M-20 -13V-1M4 -30V-1M-40 -1H20'),
      ...body.far,
      ...body.near,
      pad(
        step(step(hip, legs + 180, 4), legs + 90, 8.4),
        step(step(hip, legs + 180, 17), legs + 90, 8.4),
        5,
      ),
      roller(step(step(ankle, legs, 3), legs - 90, 6)),
      ...body.arm,
    ]
  },
}

const seatedLegCurl: Demonstration = {
  works: ['HAMSTRINGS'],
  tempo: LIFTING_FIRST,
  view: { width: 160, centre: 4 },
  scene(p, works) {
    const hip = point(-10, -38)
    const kneeAt = point(14.8, -39)
    const lean = -8
    const shin = between(97, 200, p)
    const ankle = step(kneeAt, shin, LENGTH.shin)
    const shoulder = step(hip, lean, LENGTH.torso)
    const hand = point(5, -48)
    const cushion = step(step(kneeAt, shin, 21), shin + 90, 5)
    const body = sideView(
      {
        ankle,
        foot: shin - 180,
        knee: kneeAt,
        hip,
        shoulder,
        head: step(shoulder, -2, LENGTH.head),
        hand,
        elbow: elbow(shoulder, hand, 1),
      },
      works,
    )
    return [
      frame('M-6 -1V-28M-24 -1H22M14.8 -39V-1'),
      pad(point(-20, -30.4), point(6, -30.4)),
      pad(point(-20.5, -38), point(-25, -70)),
      ...body.far,
      lever(kneeAt, cushion),
      ...body.near,
      roller(cushion),
      pad(point(5, -46), point(12, -46)),
      ...body.arm,
      handle(hand),
    ]
  },
}

const lyingLegCurl: Demonstration = {
  works: ['HAMSTRINGS'],
  tempo: LIFTING_FIRST,
  view: { width: 160, centre: 2 },
  scene(p, works) {
    const hip = point(0, -36)
    const shoulder = point(28.9, -34.6)
    const kneeAt = point(-24.9, -34.6)
    const shin = between(-94, 24, p)
    const ankle = step(kneeAt, shin, LENGTH.shin)
    const hand = point(31, -16)
    const cushion = step(step(kneeAt, shin, 21), shin + 90, 5)
    const body = sideView(
      {
        ankle,
        foot: shin - 180,
        knee: kneeAt,
        hip,
        shoulder,
        head: step(shoulder, 84, LENGTH.head),
        gaze: 84,
        hand,
        elbow: elbow(shoulder, hand, -1, 12, 14),
      },
      works,
    )
    return [
      frame('M-14 -1V-26M24 -1V-26M-34 -1H36M-24.9 -34V-1M24 -18L31 -16'),
      pad(point(-17, -28), point(33, -26.6)),
      ...body.far,
      lever(kneeAt, cushion),
      ...body.near,
      roller(cushion),
      ...body.arm,
      handle(hand),
    ]
  },
}

export const HINGES = {
  'back-extension': backExtension,
  'barbell-hip-thrust': hipThrust,
  'conventional-deadlift': conventionalDeadlift,
  'dumbbell-romanian-deadlift': romanian(dumbbellEnd, 4),
  'lying-leg-curl': lyingLegCurl,
  'romanian-deadlift': romanian(barbell, 0),
  'seated-leg-curl': seatedLegCurl,
}
