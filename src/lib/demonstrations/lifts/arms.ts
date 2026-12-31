import {
  LENGTH,
  between,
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
import { barbell, cable, dumbbell, dumbbellEnd, frame, handle, lever, pad, pulley } from '../gear'

/** Standing still while only the elbows move. */
function standing(lean = 1) {
  const ankle = point(0, -4)
  const hip = point(between(1.5, -4, lean / 10), -53.6)
  const shoulder = step(hip, lean, LENGTH.torso)
  return {
    ankle,
    hip,
    knee: knee(hip, ankle),
    shoulder,
    head: step(shoulder, lean * 0.6 + 2, LENGTH.head),
  }
}

function standingCurl(gear: (hand: Point) => { behind: Part[]; front: Part[] }): Demonstration {
  return {
    works: ['BICEPS'],
    tempo: LIFTING_FIRST,
    view: { width: 190, centre: 8 },
    scene(p, works) {
      const stance = standing()
      const elbowAt = step(stance.shoulder, 182, LENGTH.upperArm)
      const hand = step(elbowAt, between(174, 22, p), LENGTH.forearm)
      const body = sideView({ ...stance, elbow: elbowAt, hand }, works)
      const { behind, front } = gear(hand)
      // The upper arm goes on top, or the folded forearm would hide the biceps.
      return [...body.far, ...behind, ...body.near, ...body.arm.toReversed(), ...front]
    },
  }
}

const inclineCurl: Demonstration = {
  works: ['BICEPS'],
  tempo: LIFTING_FIRST,
  view: { width: 160, centre: 4 },
  scene(p, works) {
    const hip = point(6, -30)
    const lean = -36
    const shoulder = step(hip, lean, LENGTH.torso)
    // The upper arm hangs straight down behind the line of the trunk and stays there.
    const elbowAt = step(shoulder, 181, LENGTH.upperArm)
    const hand = step(elbowAt, between(178, 14, p), LENGTH.forearm)
    const body = sideView(
      {
        hip,
        knee: point(30.6, -30),
        ankle: point(32, -5),
        shoulder,
        head: step(shoulder, lean + 6, LENGTH.head),
        gaze: -28,
        elbow: elbowAt,
        hand,
      },
      works,
    )
    return [
      frame('M6 -1V-20M-22 -1L-8 -34M-26 -1H14'),
      pad(point(0, -22), point(17, -22)),
      pad(onTrunk(hip, lean, -1, -8.2), onTrunk(hip, lean, 42, -8.2)),
      ...body.far,
      dumbbellEnd(shift(hand, 2.6, -1.2)),
      ...body.near,
      ...body.arm.toReversed(),
      dumbbellEnd(hand),
    ]
  },
}

const preacherCurl: Demonstration = {
  works: ['BICEPS'],
  tempo: LOWERING_FIRST,
  view: { width: 160, centre: 4 },
  scene(p, works) {
    const hip = point(-14, -33)
    const lean = 12
    const shoulder = step(hip, lean, LENGTH.torso)
    const elbowAt = step(shoulder, 134, LENGTH.upperArm)
    const hand = step(elbowAt, between(8, 126, p), LENGTH.forearm)
    const body = sideView(
      {
        hip,
        knee: point(10.8, -31),
        ankle: point(8, -6),
        shoulder,
        head: step(shoulder, 10, LENGTH.head),
        gaze: 16,
        elbow: elbowAt,
        hand,
      },
      works,
    )
    return [
      frame('M-14 -1V-24M-24 -1H30M22 -1V-34L12 -44'),
      pad(point(-22, -25.2), point(-6, -25.2)),
      ...body.far,
      ...body.near,
      pad(step(shoulder, 157, 10), step(shoulder, 143, 34)),
      ...body.arm,
      barbell(hand, 8),
    ]
  },
}

const pushdown: Demonstration = {
  works: ['TRICEPS'],
  tempo: LIFTING_FIRST,
  view: { width: 200, centre: 8 },
  scene(p, works) {
    const stance = standing(9)
    const elbowAt = step(stance.shoulder, 178, LENGTH.upperArm)
    const hand = step(elbowAt, between(78, 172, p), LENGTH.forearm)
    const body = sideView({ ...stance, gaze: 8, elbow: elbowAt, hand }, works)
    const wheel = point(24, -112)
    return [
      frame('M42 -1V-112H24M32 -1H52'),
      ...body.far,
      ...body.near,
      cable(wheel, hand),
      pulley(wheel),
      ...body.arm,
      handle(hand),
    ]
  },
}

const overheadCableExtension: Demonstration = {
  works: ['TRICEPS'],
  tempo: LIFTING_FIRST,
  view: { width: 230, centre: -14 },
  scene(p, works) {
    const lean = 12
    const ankle = point(14, -4)
    const hip = point(-1, -51)
    const shoulder = step(hip, lean, LENGTH.torso)
    const elbowAt = step(shoulder, 14, LENGTH.upperArm)
    const hand = step(elbowAt, between(-138, 16, p), LENGTH.forearm)
    const rearAnkle = point(-16, -6)
    const body = sideView(
      {
        hip,
        ankle,
        knee: knee(hip, ankle),
        shoulder,
        head: step(shoulder, 12, LENGTH.head),
        gaze: 8,
        elbow: elbowAt,
        hand,
        farLeg: { ankle: rearAnkle, foot: 22, knee: knee(shift(hip, 2.6, -1.2), rearAnkle) },
      },
      works,
    )
    const wheel = point(-76, -42)
    return [
      frame('M-76 -1V-100M-88 -1H-64'),
      ...body.far,
      cable(wheel, hand),
      pulley(wheel),
      ...body.near,
      ...body.arm,
      handle(hand),
    ]
  },
}

const overheadDumbbellExtension: Demonstration = {
  works: ['TRICEPS'],
  tempo: LOWERING_FIRST,
  view: { width: 200 },
  scene(p, works) {
    const hip = point(-6, -29)
    const lean = -3
    const shoulder = step(hip, lean, LENGTH.torso)
    const elbowAt = step(shoulder, 9, LENGTH.upperArm)
    const forearm = between(2, -140, p)
    const hand = step(elbowAt, forearm, LENGTH.forearm)
    const body = sideView(
      {
        hip,
        knee: point(18.8, -29),
        ankle: point(18, -4),
        shoulder,
        head: step(shoulder, 0, LENGTH.head),
        elbow: elbowAt,
        hand,
      },
      works,
    )
    return [
      frame('M-6 -1V-20M-18 -1H12'),
      pad(point(-14, -21.2), point(8, -21.2)),
      pad(onTrunk(hip, lean, -2, -8.2), onTrunk(hip, lean, 22, -8.2)),
      ...body.far,
      ...body.near,
      ...body.arm,
      // It hangs from the palms, so it points at the floor whatever the forearm does.
      dumbbell(shift(hand, 0, between(-1, 4, p)), 90),
    ]
  },
}

const skullcrusher: Demonstration = {
  works: ['TRICEPS'],
  tempo: LOWERING_FIRST,
  view: { width: 160, centre: 6 },
  scene(p, works) {
    const hip = point(28.4, -31.5)
    const shoulder = step(hip, -92, LENGTH.torso)
    const elbowAt = step(shoulder, between(-10, -22, p), LENGTH.upperArm)
    const hand = step(elbowAt, between(-10, -128, p), LENGTH.forearm)
    const body = sideView(
      {
        hip,
        knee: point(52, -28.6),
        ankle: point(46, -4),
        shoulder,
        head: step(shoulder, -90, LENGTH.head),
        gaze: -90,
        elbow: elbowAt,
        hand,
      },
      works,
    )
    return [
      frame('M-14 -1V-22M30 -1V-22'),
      pad(point(-16, -24.2), point(36, -24.2)),
      ...body.far,
      ...body.near,
      ...body.arm,
      barbell(hand, 8),
    ]
  },
}

const machineTricepsPress: Demonstration = {
  works: ['TRICEPS'],
  tempo: LIFTING_FIRST,
  view: { width: 160, centre: 4 },
  scene(p, works) {
    const hip = point(-12, -30)
    const lean = -4
    const shoulder = step(hip, lean, LENGTH.torso)
    const elbowAt = step(shoulder, 152, LENGTH.upperArm)
    const hand = step(elbowAt, between(26, 150, p), LENGTH.forearm)
    const body = sideView(
      {
        hip,
        knee: point(12.8, -29),
        ankle: point(12, -4),
        shoulder,
        head: step(shoulder, 0, LENGTH.head),
        elbow: elbowAt,
        hand,
      },
      works,
    )
    return [
      frame('M-12 -1V-21M-24 -1H34M28 -1V-28L2 -38'),
      pad(point(-19, -22.2), point(2, -22.2)),
      pad(onTrunk(hip, lean, -2, -8.2), onTrunk(hip, lean, 34, -8.2)),
      ...body.far,
      ...body.near,
      pad(step(shoulder, 176, 13), step(shoulder, 164, 23)),
      lever(elbowAt, hand),
      ...body.arm,
      handle(hand),
    ]
  },
}

const FLOOR_PULLEY = point(46, -8)

const cableCrunch: Demonstration = {
  works: ['ABS'],
  tempo: LIFTING_FIRST,
  view: { width: 180, centre: 6 },
  scene(p, works) {
    const kneeAt = point(0, -4)
    const hip = step(kneeAt, -3, LENGTH.thigh)
    // The hips stay over the knees. Only the spine curls, the ribs further than the pelvis.
    const waist = step(hip, between(4, 34, p), LENGTH.pelvis)
    const ribs = between(8, 92, p)
    const shoulder = step(waist, ribs, LENGTH.ribs)
    const head = step(shoulder, ribs + between(4, 24, p), LENGTH.head)
    const hand = step(head, ribs + 70, 5.4)
    const body = sideView(
      {
        hip,
        knee: kneeAt,
        ankle: point(-24.7, -8),
        foot: 62,
        waist,
        shoulder,
        head,
        gaze: ribs + between(0, 24, p),
        hand,
        elbow: elbow(shoulder, hand, 1, 15, 14),
      },
      works,
    )
    const wheel = point(40, -104)
    return [
      frame('M54 -1V-104H40M44 -1H64'),
      pad(point(-14, -1.2), point(8, -1.2), 2.4),
      ...body.far,
      ...body.near,
      cable(wheel, hand),
      pulley(wheel),
      ...body.arm,
    ]
  },
}

const hangingLegRaise: Demonstration = {
  works: ['ABS'],
  tempo: LIFTING_FIRST,
  view: { width: 230, centre: 6 },
  scene(p, works) {
    const hand = point(0, -132)
    const shoulder = point(between(0, -3, p), -97)
    // The legs lead and the pelvis curls up after them, which is where the abs shorten.
    const tilt = p ** 1.6
    const waist = step(shoulder, between(181, 176, tilt), LENGTH.ribs)
    const hip = step(waist, between(181, 146, tilt), LENGTH.pelvis)
    const kneeAt = step(hip, between(178, 72, p), LENGTH.thigh)
    const shin = between(181, 82, p)
    const ankle = step(kneeAt, shin, LENGTH.shin)
    const body = sideView(
      {
        hip,
        waist,
        knee: kneeAt,
        ankle,
        foot: shin - 180 + 30,
        shoulder,
        head: shift(shoulder, 1.5, -10),
        hand,
        elbow: elbow(shoulder, hand, 1),
      },
      works,
    )
    return [
      frame('M-40 -1V-132H12M-50 -1H-30'),
      ...body.far,
      ...body.near,
      ...body.arm,
      handle(hand),
    ]
  },
}

export const ARMS_AND_ABS = {
  'barbell-curl': standingCurl((hand) => ({ behind: [], front: [barbell(hand, 10)] })),
  'cable-biceps-curl': standingCurl((hand) => ({
    behind: [frame('M46 -1V-80M36 -1H56'), cable(FLOOR_PULLEY, hand), pulley(FLOOR_PULLEY)],
    front: [handle(hand)],
  })),
  'cable-crunch': cableCrunch,
  'cable-triceps-pushdown': pushdown,
  'dumbbell-biceps-curl': standingCurl((hand) => ({
    behind: [dumbbellEnd(shift(hand, 2.6, -1.2))],
    front: [dumbbellEnd(hand)],
  })),
  'dumbbell-overhead-triceps-extension': overheadDumbbellExtension,
  'ez-bar-skullcrusher': skullcrusher,
  'hanging-leg-raise': hangingLegRaise,
  'incline-dumbbell-curl': inclineCurl,
  'machine-triceps-press': machineTricepsPress,
  'overhead-cable-triceps-extension': overheadCableExtension,
  'preacher-curl': preacherCurl,
}
