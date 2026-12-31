import {
  LENGTH,
  between,
  blend,
  elbow,
  mirror,
  point,
  shift,
  step,
  wideView,
  type HalfPose,
} from '../body'
import { type Demonstration, LIFTING_FIRST } from '../draw'
import { cable, dumbbell, frame, handle, lever, pad, pulley } from '../gear'

const NECK = point(0, -83)
const HIP = shift(NECK, 0, LENGTH.torso)
const SHOULDER = point(10.6, -80.4)
const STANDING = { hip: point(4.6, -53.6), knee: point(6.6, -28.8), ankle: point(7.8, -4) }

/** A raised arm at this angle from straight up, with the slight bend that never changes. */
const raised = (shoulder: { x: number; y: number }, degrees: number, side: 1 | -1 = 1) => {
  const elbowAt = step(shoulder, side * degrees, LENGTH.upperArm)
  return { elbow: elbowAt, hand: step(elbowAt, side * (degrees - 8), LENGTH.forearm - 0.6) }
}

const dumbbellLateralRaise: Demonstration = {
  works: ['SIDE_DELT'],
  tempo: LIFTING_FIRST,
  scene(p, works) {
    const shoulder = shift(SHOULDER, 0, -0.8 * p)
    const arm = raised(shoulder, between(172, 91, p))
    const turn = between(80, 0, p)
    const body = wideView({ hip: HIP, neck: NECK, right: { ...STANDING, shoulder, ...arm } }, works)
    return [
      ...body.legs,
      ...body.trunk,
      ...body.arms,
      dumbbell(mirror(arm.hand), -turn),
      dumbbell(arm.hand, turn),
    ]
  },
}

const cableLateralRaise: Demonstration = {
  works: ['SIDE_DELT'],
  tempo: LIFTING_FIRST,
  view: { width: 190, centre: -12 },
  scene(p, works) {
    // The working arm starts across the body, at the far hip, with the cable already pulling.
    const shoulder = shift(SHOULDER, 0, -0.8 * p)
    const arm = raised(shoulder, between(206, 91, p))
    const post = point(-44, -70)
    const resting: HalfPose = {
      hip: mirror(STANDING.hip),
      knee: mirror(STANDING.knee),
      ankle: mirror(STANDING.ankle),
      shoulder: mirror(SHOULDER),
      hand: post,
      elbow: elbow(mirror(SHOULDER), post, -1),
      resting: true,
    }
    const wheel = point(-44, -42)
    const body = wideView(
      { hip: HIP, neck: NECK, right: { ...STANDING, shoulder, ...arm }, left: resting },
      works,
    )
    return [
      frame('M-44 -1V-104M-54 -1H-34'),
      ...body.legs,
      ...body.trunk,
      cable(wheel, arm.hand),
      pulley(wheel),
      ...body.arms,
      handle(arm.hand),
    ]
  },
}

/** Sitting and facing the viewer, or facing away, so the thighs are seen almost end on. */
const SEATED = { hip: point(5, -34), knee: point(9, -30.4), ankle: point(9.4, -5) }
const SEATED_NECK = point(0, -34 - LENGTH.torso)
const SEATED_HIP = point(0, -34)
const SEATED_SHOULDER = shift(SEATED_NECK, 10.6, 2.6)

const machineLateralRaise: Demonstration = {
  works: ['SIDE_DELT'],
  tempo: LIFTING_FIRST,
  view: { width: 160 },
  scene(p, works) {
    const angle = between(168, 91, p)
    const elbowAt = step(SEATED_SHOULDER, angle, LENGTH.upperArm)
    // The forearms point at the viewer, holding the handles.
    const hand = shift(elbowAt, between(-1, 0, p), 5)
    const cushion = step(step(SEATED_SHOULDER, angle, 13), angle - 90, 6.4)
    const pivot = shift(SEATED_SHOULDER, 2, 0)
    const body = wideView(
      {
        hip: SEATED_HIP,
        neck: SEATED_NECK,
        right: { ...SEATED, shoulder: SEATED_SHOULDER, elbow: elbowAt, hand },
      },
      works,
    )
    const side = (flip: boolean) => {
      const at = (place: { x: number; y: number }) => (flip ? mirror(place) : place)
      return [lever(at(pivot), at(cushion)), pad(point(0, 0), point(0, 0), 7, at(cushion))]
    }
    return [
      frame('M0 -1V-90M-16 -1H16'),
      pad(point(0, -38), point(0, -76), 16),
      pad(point(-10, -26.4), point(10, -26.4)),
      ...side(true),
      ...side(false),
      ...body.trunk,
      ...body.legs,
      ...body.arms,
    ]
  },
}

/** From behind, where the rear delts can be seen working. */
const reversePecDeck: Demonstration = {
  works: ['REAR_DELT'],
  tempo: LIFTING_FIRST,
  view: { width: 160 },
  scene(p, works) {
    // The arms start straight ahead, away from the viewer, and sweep out to the sides.
    const sweep = Math.sin((between(14, 90, p) * Math.PI) / 180)
    const elbowAt = shift(SEATED_SHOULDER, LENGTH.upperArm * sweep, 0.6)
    const hand = shift(elbowAt, 16 * Math.sin((between(2, 78, p) * Math.PI) / 180), 0.4)
    const body = wideView(
      {
        hip: SEATED_HIP,
        neck: SEATED_NECK,
        right: { ...SEATED, shoulder: SEATED_SHOULDER, elbow: elbowAt, hand },
      },
      works,
    )
    return [
      frame('M0 -1V-92M-16 -1H16'),
      ...body.legs,
      lever(point(-4, -90), shift(mirror(hand), 0, -3)),
      lever(point(4, -90), shift(hand, 0, -3)),
      ...body.arms,
      handle(mirror(hand)),
      handle(hand),
      pad(point(-10, -26.4), point(10, -26.4)),
      ...body.trunk,
    ]
  },
}

const lowToHighFly: Demonstration = {
  works: ['CHEST'],
  tempo: LIFTING_FIRST,
  view: { width: 200 },
  scene(p, works) {
    // The hands sweep up and in until they meet in front of the collarbones.
    const arc = Math.sin(Math.PI * p)
    const elbowAt = shift(
      blend(step(SHOULDER, 146, LENGTH.upperArm), point(15, -75), p),
      0.8 * arc,
      0,
    )
    const hand = shift(blend(step(SHOULDER, 140, 34), point(2.4, -85), p), 8 * arc, 0)
    const wheel = point(66, -8)
    const body = wideView(
      { hip: HIP, neck: NECK, right: { ...STANDING, shoulder: SHOULDER, elbow: elbowAt, hand } },
      works,
    )
    return [
      frame('M-66 -1V-104M66 -1V-104M-76 -1H-56M56 -1H76'),
      cable(mirror(wheel), mirror(hand)),
      cable(wheel, hand),
      pulley(mirror(wheel)),
      pulley(wheel),
      ...body.legs,
      ...body.trunk,
      ...body.arms,
      handle(mirror(hand)),
      handle(hand),
    ]
  },
}

export const RAISES = {
  'cable-lateral-raise': cableLateralRaise,
  'dumbbell-lateral-raise': dumbbellLateralRaise,
  'low-to-high-cable-fly': lowToHighFly,
  'machine-lateral-raise': machineLateralRaise,
  'reverse-pec-deck': reversePecDeck,
}
