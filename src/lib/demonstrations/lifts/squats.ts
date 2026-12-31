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
  type SidePose,
} from '../body'
import { type Demonstration, LIFTING_FIRST, LOWERING_FIRST } from '../draw'
import {
  barbell,
  block,
  cable,
  dumbbell,
  dumbbellEnd,
  frame,
  handle,
  lever,
  pad,
  roller,
} from '../gear'

const DEGREES = 180 / Math.PI

/** The ankle of a flat foot, and how far ahead of it the middle of that foot is. */
const ANKLE = point(0, -4)
const MIDFOOT = 4

/** The trunk leans exactly as far as it takes to bring the shoulder over this x. */
const leanTo = (hipX: number, x: number) => Math.asin((x - hipX) / LENGTH.torso) * DEGREES

const backSquat: Demonstration = {
  works: ['QUADS', 'GLUTES'],
  tempo: LOWERING_FIRST,
  view: { width: 200 },
  scene(p, works) {
    const kneeAt = step(ANKLE, between(3, 33, p), LENGTH.shin)
    const hip = step(kneeAt, -between(3, 97, p), LENGTH.thigh)
    // The bar sits behind the shoulder and stays over the middle of the foot.
    const lean = leanTo(hip.x, MIDFOOT + between(2, 4, p))
    const shoulder = step(hip, lean, LENGTH.torso)
    const bar = step(shoulder, lean - 78, 5.4)
    const hand = shift(bar, 1.6, 0.4)
    const body = sideView(
      {
        ankle: ANKLE,
        knee: kneeAt,
        hip,
        shoulder,
        head: step(shoulder, lean * 0.55 + 4, LENGTH.head),
        gaze: lean * 0.35,
        hand,
        elbow: elbow(shoulder, hand, -1, 14, 12),
      },
      works,
    )
    return [...body.far, ...body.near, ...body.arm, barbell(bar)]
  },
}

const gobletSquat: Demonstration = {
  works: ['QUADS', 'GLUTES'],
  tempo: LOWERING_FIRST,
  scene(p, works) {
    const kneeAt = step(ANKLE, between(3, 35, p), LENGTH.shin)
    const hip = step(kneeAt, -between(3, 101, p), LENGTH.thigh)
    // Held in front, the weight balances the hips, so the trunk stays more upright.
    const lean = leanTo(hip.x, between(2, 1.5, p))
    const shoulder = step(hip, lean, LENGTH.torso)
    const weight = onTrunk(hip, lean, 21, 11)
    const hand = step(weight, lean, 5)
    const body = sideView(
      {
        ankle: ANKLE,
        knee: kneeAt,
        hip,
        shoulder,
        head: step(shoulder, lean * 0.5 + 3, LENGTH.head),
        gaze: lean * 0.2,
        hand,
        elbow: elbow(shoulder, hand, 1, 17, 14),
      },
      works,
    )
    return [...body.far, ...body.near, ...body.arm, dumbbell(weight, lean + 90)]
  },
}

const hackSquat: Demonstration = {
  works: ['QUADS'],
  tempo: LOWERING_FIRST,
  view: { width: 200, centre: -4 },
  scene(p, works) {
    // The sled runs down a rail that leans back this far.
    const rail = -35
    const ankle = point(25, -14)
    const top = step(step(ankle, rail, 47), rail - 90, 6)
    const down = between(0, 26, p)
    const hip = step(top, rail + 180, down)
    const shoulder = step(hip, rail, LENGTH.torso)
    const hand = step(shoulder, rail + 78, 9)
    const body = sideView(
      {
        ankle,
        foot: rail,
        knee: knee(hip, ankle),
        hip,
        shoulder,
        head: step(shoulder, rail + 3, LENGTH.head),
        gaze: -22,
        hand,
        elbow: elbow(shoulder, hand, 1, 14, 13),
      },
      works,
    )
    const slide = shift(hip, -top.x, -top.y)
    const behind = (along: number, out: number) => onTrunk(top, rail, along, -out)
    return [
      frame('M-52 -92L14 -2M-52 -92V-1M-60 -1H40'),
      pad(step(ankle, rail + 180 - 40, 7), step(ankle, rail + 180 + 52, 6), 3),
      pad(behind(-4, 8.6), behind(40, 8.6), 4.6, slide),
      ...body.far,
      ...body.near,
      pad(behind(33.4, 3), behind(33.4, -5), 4.6, slide),
      ...body.arm,
      handle(hand),
    ]
  },
}

const legPress: Demonstration = {
  works: ['QUADS'],
  tempo: LOWERING_FIRST,
  view: { width: 180, centre: 6 },
  scene(p, works) {
    const hip = point(-10, -17)
    const lean = -48
    const shoulder = step(hip, lean, LENGTH.torso)
    // The sled travels along a 45 degree rail.
    const rail = 45
    const ankle = step(step(hip, rail, between(48, 27, p)), rail - 90, 5)
    const hand = point(-6, -15)
    const body = sideView(
      {
        ankle,
        foot: rail - 180,
        knee: knee(hip, ankle, -1),
        hip,
        shoulder,
        head: step(shoulder, lean + 14, LENGTH.head),
        gaze: -28,
        hand,
        elbow: elbow(shoulder, hand, -1),
      },
      works,
    )
    const plate = (along: number) => step(step(ankle, rail, 6.4), rail - 90, along)
    const sled = step(plate(1), rail, 9)
    return [
      frame('M-6 -4L58 -68M58 -68V-1M-40 -1H64M-34 -1V-22M-10 -1V-10'),
      pad(point(-41, -39.5), point(-14.5, -10.6)),
      pad(point(-13, -9.4), point(0, -12)),
      ...body.far,
      ...body.near,
      lever(plate(-10), plate(15)),
      barbell(sled, 11),
      ...body.arm,
      handle(hand),
    ]
  },
}

const splitSquat: Demonstration = {
  works: ['QUADS', 'GLUTES'],
  tempo: LOWERING_FIRST,
  scene(p, works) {
    const ankle = point(12, -4)
    const bottom = step(step(ankle, 12, LENGTH.shin), -93, LENGTH.thigh)
    const hip = blend(point(-1, -51), bottom, p)
    const lean = between(4, 14, p)
    const shoulder = step(hip, lean, LENGTH.torso)
    const hand = shift(shoulder, 0.5, 35.4)
    const rearAnkle = point(-34, -26)
    const body = sideView(
      {
        ankle,
        knee: knee(hip, ankle),
        hip,
        shoulder,
        head: step(shoulder, lean * 0.6, LENGTH.head),
        gaze: 4,
        hand,
        elbow: elbow(shoulder, hand, -1),
        farLeg: { ankle: rearAnkle, knee: knee(shift(hip, 2.6, -1.2), rearAnkle), foot: 172 },
      },
      works,
    )
    return [
      frame('M-46 -1V-18M-26 -1V-18'),
      pad(point(-48, -19.4), point(-24, -19.4)),
      ...body.far,
      dumbbellEnd(shift(hand, 2.6, -1.2)),
      ...body.near,
      ...body.arm,
      dumbbell(hand),
    ]
  },
}

const legExtension: Demonstration = {
  works: ['QUADS'],
  tempo: LIFTING_FIRST,
  view: { width: 160, centre: 0 },
  scene(p, works) {
    const hip = point(-12, -38)
    const kneeAt = point(12.8, -39)
    const lean = -28
    const shin = between(190, 94, p)
    const ankle = step(kneeAt, shin, LENGTH.shin)
    const shoulder = step(hip, lean, LENGTH.torso)
    const hand = point(-7, -35)
    const cushion = step(step(kneeAt, shin, 20.5), shin - 90, 5)
    const body = sideView(
      {
        ankle,
        foot: shin - 180,
        knee: kneeAt,
        hip,
        shoulder,
        head: step(shoulder, -12, LENGTH.head),
        gaze: 2,
        hand,
        elbow: elbow(shoulder, hand, -1),
      },
      works,
    )
    return [
      frame('M-6 -1V-28M-26 -1H22M12.8 -39V-1'),
      pad(point(-20, -30.4), point(6, -30.4)),
      pad(point(-22, -36), point(-38, -66)),
      ...body.far,
      lever(kneeAt, cushion),
      ...body.near,
      roller(cushion),
      ...body.arm,
      handle(hand),
    ]
  },
}

/** Knees on the floor, shins flat behind. */
const KNEELING = {
  knee: point(0, -4),
  ankle: point(-24.7, -8),
  foot: 62,
} satisfies Partial<SidePose>

const reverseNordic: Demonstration = {
  works: ['QUADS'],
  tempo: LOWERING_FIRST,
  view: { width: 170, centre: -16 },
  scene(p, works) {
    // Knee, hip and shoulder stay in one line and lean back together.
    const lean = between(0, -52, p)
    const hip = step(KNEELING.knee, lean, LENGTH.thigh)
    const shoulder = step(hip, lean, LENGTH.torso)
    const hand = onTrunk(hip, lean, 25, 6)
    const body = sideView(
      {
        ...KNEELING,
        hip,
        shoulder,
        head: step(shoulder, lean + 8, LENGTH.head),
        gaze: lean + 14,
        hand,
        elbow: elbow(shoulder, hand, 1, 12, 13),
      },
      works,
    )
    return [pad(point(-14, -1.2), point(8, -1.2), 2.4), ...body.far, ...body.near, ...body.arm]
  },
}

const nordicCurl: Demonstration = {
  works: ['HAMSTRINGS'],
  tempo: { out: 2.6, back: 1.1 },
  view: { width: 170, centre: 20 },
  scene(p, works) {
    const lean = between(2, 72, p)
    const hip = step(KNEELING.knee, lean, LENGTH.thigh)
    const shoulder = step(hip, lean, LENGTH.torso)
    // Hands wait at the chest, then go out to meet the floor.
    const hand = blend(onTrunk(hip, lean, 24, 12), shift(shoulder, 15, 14), p ** 2)
    const body = sideView(
      {
        ...KNEELING,
        hip,
        shoulder,
        head: step(shoulder, lean, LENGTH.head),
        gaze: lean * 0.8,
        hand,
        elbow: elbow(shoulder, hand, 1, 17, 15),
      },
      works,
    )
    return [
      pad(point(-14, -1.2), point(8, -1.2), 2.4),
      ...body.far,
      ...body.near,
      ...body.arm,
      frame('M-20 -1V-13'),
      roller(point(-20, -11.4)),
    ]
  },
}

/** Rises onto the ball of the foot, which stays where it is. */
function calfRaise(p: number, height: number) {
  const foot = between(-20, 36, p)
  const ball = point(7, -height)
  const heel = step(ball, foot - 90, 7)
  return { foot, ankle: step(heel, foot, 3.8) }
}

const standingCalfRaise: Demonstration = {
  works: ['CALVES'],
  tempo: LIFTING_FIRST,
  view: { width: 200 },
  scene(p, works) {
    const { foot, ankle } = calfRaise(p, 9)
    const hip = shift(ankle, between(3.4, 3, p), -49.8)
    const shoulder = step(hip, 1, LENGTH.torso)
    const hand = shift(shoulder, 9, -1)
    const body = sideView(
      {
        ankle,
        foot,
        knee: knee(hip, ankle),
        hip,
        shoulder,
        head: step(shoulder, 4, LENGTH.head),
        hand,
        elbow: elbow(shoulder, hand, 1, 15, 14),
      },
      works,
    )
    const pivot = point(44, -90)
    return [
      frame('M44 -1V-100M34 -1H54'),
      block(3, 22, 9),
      ...body.far,
      lever(pivot, shift(shoulder, 0, -6)),
      pad(point(-6, 0), point(6, 0), 4.6, shift(shoulder, 0, -6)),
      ...body.near,
      ...body.arm,
      handle(hand),
    ]
  },
}

const dumbbellCalfRaise: Demonstration = {
  works: ['CALVES'],
  tempo: LIFTING_FIRST,
  view: { width: 200 },
  scene(p, works) {
    const { foot, ankle } = calfRaise(p, 9)
    const hip = shift(ankle, between(3.4, 3, p), -49.8)
    const shoulder = step(hip, 1, LENGTH.torso)
    const hand = shift(shoulder, 0, 35.4)
    const body = sideView(
      {
        ankle,
        foot,
        knee: knee(hip, ankle),
        hip,
        shoulder,
        head: step(shoulder, 4, LENGTH.head),
        hand,
        elbow: elbow(shoulder, hand, -1),
      },
      works,
    )
    return [
      block(3, 30, 9),
      ...body.far,
      dumbbell(shift(hand, 2.6, -1.2)),
      ...body.near,
      ...body.arm,
      dumbbell(hand),
    ]
  },
}

const seatedCalfRaise: Demonstration = {
  works: ['CALVES'],
  tempo: LIFTING_FIRST,
  view: { width: 160, centre: -4 },
  scene(p, works) {
    const { foot, ankle } = calfRaise(p, 7)
    const hip = point(-24, -35)
    const kneeAt = knee(hip, ankle)
    const shoulder = step(hip, 4, LENGTH.torso)
    const cushion = step(kneeAt, -30, 8)
    const hand = shift(cushion, 6, -3)
    const body = sideView(
      {
        ankle,
        foot,
        knee: kneeAt,
        hip,
        shoulder,
        head: step(shoulder, 4, LENGTH.head),
        gaze: 8,
        hand,
        elbow: elbow(shoulder, hand, 1),
      },
      works,
    )
    return [
      frame('M-26 -1V-26M-34 -1H40M36 -1V-24'),
      block(3, 20, 7),
      pad(point(-34, -27.6), point(-16, -27.6)),
      ...body.far,
      ...body.near,
      lever(point(36, -24), hand),
      pad(point(-4, 0), point(4, 0), 5, cushion),
      ...body.arm,
      cable(cushion, hand),
      handle(hand),
    ]
  },
}

export const SQUATS = {
  'barbell-back-squat': backSquat,
  'bulgarian-split-squat': splitSquat,
  'dumbbell-calf-raise': dumbbellCalfRaise,
  'goblet-squat': gobletSquat,
  'hack-squat': hackSquat,
  'leg-extension': legExtension,
  'leg-press': legPress,
  'nordic-hamstring-curl': nordicCurl,
  'reverse-nordic-curl': reverseNordic,
  'seated-calf-raise': seatedCalfRaise,
  'standing-calf-raise': standingCalfRaise,
}
