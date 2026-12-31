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
  wideView,
} from '../body'
import { type Demonstration, LIFTING_FIRST } from '../draw'
import { barbell, block, cable, dumbbell, frame, handle, lever, pad, pulley } from '../gear'

const barbellRow: Demonstration = {
  works: ['BACK'],
  tempo: LIFTING_FIRST,
  view: { width: 180, centre: 2 },
  scene(p, works) {
    const ankle = point(0, -4)
    const kneeAt = step(ankle, 4, LENGTH.shin)
    const hip = step(kneeAt, -32, LENGTH.thigh)
    const lean = 54
    const shoulder = step(hip, lean, LENGTH.torso)
    const hand = blend(point(9, shoulder.y + 35.2), onTrunk(hip, lean, 13, 8.5), p)
    const body = sideView(
      {
        ankle,
        knee: kneeAt,
        hip,
        shoulder,
        head: step(shoulder, lean, LENGTH.head),
        gaze: 48,
        hand,
        elbow: elbow(shoulder, hand, 1, between(LENGTH.upperArm, 17, p)),
      },
      works,
    )
    return [...body.far, ...body.near, ...body.arm, barbell(hand)]
  },
}

const singleArmRow: Demonstration = {
  works: ['BACK'],
  tempo: LIFTING_FIRST,
  view: { width: 160, centre: 0 },
  scene(p, works) {
    const hip = point(-14, -51)
    const lean = 80
    const shoulder = step(hip, lean, LENGTH.torso)
    const ankle = point(-28, -4)
    const benchKnee = point(-10, -28.6)
    const support = point(19, -26.4)
    const hand = blend(shift(shoulder, 1, 35.3), onTrunk(hip, lean, 12, 8), p)
    const body = sideView(
      {
        ankle,
        knee: knee(hip, ankle),
        hip,
        shoulder,
        head: step(shoulder, lean, LENGTH.head),
        gaze: 74,
        hand,
        elbow: elbow(shoulder, hand, 1, between(LENGTH.upperArm, 17.6, p)),
        farLeg: { knee: benchKnee, ankle: point(-34, -29), foot: 80 },
        farArm: { hand: support, elbow: elbow(shift(shoulder, 2.6, -1.2), support, 1) },
      },
      works,
    )
    return [
      frame('M-34 -1V-21M22 -1V-21'),
      pad(point(-38, -22.6), point(28, -22.6)),
      ...body.far,
      ...body.near,
      ...body.arm,
      dumbbell(hand),
    ]
  },
}

const chestSupportedRow: Demonstration = {
  works: ['BACK'],
  tempo: LIFTING_FIRST,
  view: { width: 180, centre: 14 },
  scene(p, works) {
    const hip = point(-10, -31)
    const lean = 8
    const shoulder = step(hip, lean, LENGTH.torso)
    const pivot = point(34, -6)
    const hand = blend(shift(shoulder, 32.6, 13), onTrunk(hip, lean, 14, 5), p)
    const body = sideView(
      {
        hip,
        knee: point(14.8, -31),
        ankle: point(18, -7),
        shoulder,
        head: step(shoulder, 4, LENGTH.head),
        hand,
        elbow: elbow(shoulder, hand, 1),
      },
      works,
    )
    return [
      frame('M-10 -1V-22M-20 -1H56M34 -1V-30L11 -46'),
      block(10, 30, 3),
      pad(point(-17, -23.2), point(3, -23.2)),
      ...body.far,
      ...body.near,
      pad(onTrunk(hip, lean, 13, 10), onTrunk(hip, lean, 25, 10.6)),
      lever(pivot, hand),
      ...body.arm,
      handle(hand),
    ]
  },
}

const seatedCableRow: Demonstration = {
  works: ['BACK'],
  tempo: LIFTING_FIRST,
  view: { width: 180, centre: 18 },
  scene(p, works) {
    const hip = point(-16, -23)
    const lean = 1
    const shoulder = step(hip, lean, LENGTH.torso)
    const ankle = point(29, -13)
    const hand = blend(shift(shoulder, 32, 14.6), onTrunk(hip, lean, 13, 7), p)
    const body = sideView(
      {
        hip,
        knee: knee(hip, ankle),
        ankle,
        foot: -68,
        shoulder,
        head: step(shoulder, 3, LENGTH.head),
        hand,
        elbow: elbow(shoulder, hand, 1),
      },
      works,
    )
    const wheel = point(66, -37)
    return [
      frame('M-16 -1V-13M66 -1V-70M-28 -1H74'),
      pad(point(-27, -15), point(8, -15)),
      pad(point(31, -4), point(38, -22), 3),
      ...body.far,
      ...body.near,
      cable(wheel, hand),
      pulley(wheel),
      ...body.arm,
      handle(hand),
    ]
  },
}

const latPulldown: Demonstration = {
  works: ['BACK'],
  tempo: LIFTING_FIRST,
  view: { width: 200, centre: 8 },
  scene(p, works) {
    const hip = point(-6, -30)
    const lean = -17
    // The shoulders ride up with the bar and come down first.
    const shoulder = shift(step(hip, lean, LENGTH.torso), 0, between(-0.8, 0.4, p))
    const hand = blend(shift(shoulder, 13, -32), onTrunk(hip, lean, 28, 9), p)
    const body = sideView(
      {
        hip,
        knee: point(18.8, -29),
        ankle: point(16, -4),
        shoulder,
        head: step(shoulder, -5, LENGTH.head),
        gaze: -8,
        hand,
        elbow: elbow(shoulder, hand, 1, between(LENGTH.upperArm, 15, p)),
      },
      works,
    )
    const wheel = point(6, -118)
    return [
      frame('M36 -1V-118H6M20 -1H46M-6 -1V-20'),
      pad(point(-15, -22), point(5, -22)),
      ...body.far,
      ...body.near,
      frame('M15 -37H36'),
      pad(point(11, -37.4), point(16, -37.4), 5.4),
      cable(wheel, hand),
      pulley(wheel),
      ...body.arm,
      handle(hand),
    ]
  },
}

/** From behind, where the back can be seen working. */
const weightedPullUp: Demonstration = {
  works: ['BACK'],
  tempo: LIFTING_FIRST,
  view: { width: 236 },
  scene(p, works) {
    const up = between(0, 24, p)
    const neck = point(0, -99 - up)
    const hip = shift(neck, 0, LENGTH.torso)
    const shoulder = shift(neck, 10.6, between(1, 3, p))
    const hand = point(20, -132)
    const plate = shift(hip, 0, 24)
    const body = wideView(
      {
        hip,
        neck,
        right: {
          hip: shift(hip, 4.4, 0),
          knee: shift(hip, 5, 24.8),
          ankle: shift(hip, 3.6, 49),
          shoulder,
          hand,
          elbow: elbow(shoulder, hand, 1),
        },
      },
      works,
    )
    return [
      frame('M-52 -1V-132H52V-1'),
      cable(shift(hip, 0, 2), plate),
      barbell(plate, 12.8),
      ...body.legs,
      ...body.trunk,
      ...body.arms,
    ]
  },
}

const facePull: Demonstration = {
  works: ['REAR_DELT'],
  tempo: LIFTING_FIRST,
  view: { width: 190, centre: 14 },
  scene(p, works) {
    const ankle = point(4, -4)
    const hip = point(-2, -51)
    const shoulder = step(hip, -2, LENGTH.torso)
    const hand = blend(shift(shoulder, 35, -1), shift(shoulder, 5.4, -9), p)
    const rearAnkle = point(-12, -4)
    const body = sideView(
      {
        hip,
        knee: knee(hip, ankle),
        ankle,
        shoulder,
        head: step(shoulder, 2, LENGTH.head),
        hand,
        // The elbow goes out to the side and back, level with the shoulder.
        elbow: blend(shift(shoulder, 18.4, -0.5), shift(shoulder, -9, -0.5), p),
        farLeg: { ankle: rearAnkle, knee: knee(shift(hip, 2.6, -1.2), rearAnkle) },
      },
      works,
    )
    const wheel = point(72, -90)
    return [
      frame('M72 -1V-108M62 -1H82'),
      ...body.far,
      ...body.near,
      cable(wheel, hand),
      pulley(wheel),
      ...body.arm,
      handle(hand),
    ]
  },
}

export const PULLS = {
  'barbell-row': barbellRow,
  'cable-face-pull': facePull,
  'chest-supported-row': chestSupportedRow,
  'lat-pulldown': latPulldown,
  'seated-cable-row': seatedCableRow,
  'single-arm-dumbbell-row': singleArmRow,
  'weighted-pull-up': weightedPullUp,
}
