import type { Muscle } from '@/lib/validation/domain'

/**
 * The drawn lifter.
 *
 * One unit is a hundredth of the lifter's height. As in SVG, x runs right and y runs down, with
 * the floor at y = 0. Seen from the side the lifter faces right, so "forward" is always +x.
 */
export interface Point {
  x: number
  y: number
}

/** Joint to joint. The forearm runs to the middle of the grip. */
export const LENGTH = {
  shin: 25,
  thigh: 25,
  torso: 29,
  pelvis: 14,
  ribs: 15,
  upperArm: 18.6,
  forearm: 17,
  head: 10.5,
} as const

const RADIANS = Math.PI / 180

export const point = (x: number, y: number): Point => ({ x, y })
export const shift = (from: Point, x: number, y: number): Point => point(from.x + x, from.y + y)
export const between = (from: number, to: number, progress: number) => from + (to - from) * progress
export const blend = (from: Point, to: Point, progress: number): Point =>
  point(between(from.x, to.x, progress), between(from.y, to.y, progress))

/** A step from a point. 0 degrees is straight up, 90 is forward, 180 is straight down. */
export const step = (from: Point, degrees: number, length: number): Point =>
  shift(from, Math.sin(degrees * RADIANS) * length, -Math.cos(degrees * RADIANS) * length)

/** A place on the trunk, however it leans: so far up from the hip, and so far out to the front. */
export const onTrunk = (hip: Point, lean: number, along: number, front: number): Point =>
  step(step(hip, lean, along), lean + 90, front)

/**
 * The knee or elbow between two ends that are already placed. `side` picks which way it folds:
 * looking from the first end to the second, 1 is to the right and -1 to the left.
 */
export function joint(from: Point, to: Point, first: number, second: number, side: 1 | -1): Point {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const apart = Math.hypot(dx, dy)
  const reach = Math.min(apart, first + second)
  const along = (first ** 2 - second ** 2 + reach ** 2) / (2 * reach)
  const out = Math.sqrt(Math.max(0, first ** 2 - along ** 2)) * side
  return point(from.x + (dx * along - dy * out) / apart, from.y + (dy * along + dx * out) / apart)
}

export const knee = (hip: Point, ankle: Point, side: 1 | -1 = -1) =>
  joint(hip, ankle, LENGTH.thigh, LENGTH.shin, side)

/**
 * The upper arm looks shorter when it points partly at the viewer, hence the optional lengths. It
 * never looks too short to reach the hand.
 */
export function elbow(
  shoulder: Point,
  hand: Point,
  side: 1 | -1,
  upperArm: number = LENGTH.upperArm,
  forearm: number = LENGTH.forearm,
): Point {
  const apart = Math.hypot(hand.x - shoulder.x, hand.y - shoulder.y)
  return joint(shoulder, hand, Math.max(upperArm, apart - forearm), forearm, side)
}

/** One piece of the drawing at one moment. Its picture never changes, only where it sits. */
export interface Part {
  svg: string
  at: Point
  turn: number
  /** Along its own length. Below 1 it points partly toward the viewer. */
  stretch: number
}

const SKIN = { near: '#d9cfc0', far: '#8d8375' }
const OUTLINE = 'stroke="#1d1916" stroke-width=".7"'
const WORKING = '#f5b301'

/**
 * Outlines in each bone's own space: it starts at the first joint and runs along x to the second.
 * On a limb hanging down, the front is -y. On the trunk, which runs up from the hip, it is +y.
 */
const BONES = {
  thigh: {
    length: LENGTH.thigh,
    path: 'M0 -5.6A5.6 5.6 0 0 0 -1 5.4C8 6.6 17 5 25 3.7A3.7 3.7 0 0 0 25 -3.7C18 -5.4 8 -6.4 0 -5.6Z',
  },
  shin: {
    length: LENGTH.shin,
    path: 'M0 -3.6A3.6 3.6 0 0 0 0 3.6C4 5.8 9 5.7 13 4.4C18 3 22 2.3 25 2.1A2.1 2.1 0 0 0 25 -2.1C17 -2.6 8 -3.2 0 -3.6Z',
  },
  upperArm: {
    length: LENGTH.upperArm,
    path: 'M0 -4.6A4.6 4.6 0 0 0 0 4.6C6 4.6 13 3.8 18.6 2.9A2.9 2.9 0 0 0 18.6 -2.9C12 -4.2 6 -4.6 0 -4.6Z',
  },
  forearm: {
    length: LENGTH.forearm,
    path: 'M0 -2.9A2.9 2.9 0 0 0 0 2.9C5 3.5 10 2.3 13.6 1.9C14.4 3 18.4 3.2 19.4 1.6C20 .4 20 -1 19.2 -1.9C18 -3 14.6 -2.8 13.6 -1.9C9 -3 5 -3.5 0 -2.9Z',
  },
  torso: {
    length: LENGTH.torso,
    path: 'M-1 -6C-6 -4 -6 4 -1 5.2C6 5.6 11 5 15 5.6C21 7.8 27 7.4 31 3.4C33 0 32 -4 28 -5.8C22 -7.2 17 -5.6 12 -4.6C7 -4.4 4 -6.6 -1 -6Z',
  },
  pelvis: {
    length: LENGTH.pelvis,
    path: 'M-1 -6C-6 -4 -6 4 -1 5.2C5 5.6 10 5 14 5.2A5 5 0 0 0 14 -4.7C8 -4.4 4 -6.6 -1 -6Z',
  },
  ribs: {
    length: LENGTH.ribs,
    path: 'M0 -4.7A5 5 0 0 0 0 5.2C6 7.8 12 7.4 17 3.4C19 0 18 -4 14 -5.8C8 -7.2 4 -5.6 0 -4.7Z',
  },
  /** The trunk seen from the front or the back. */
  wideTorso: {
    length: LENGTH.torso,
    path: 'M-1 -7.2C-3 -4 -3 4 -1 7.2C4 7.6 9 6.6 13 6.6C18 7.6 22 9.4 27 11.6C30 10.4 31 6 31.6 2.4V-2.4C31 -6 30 -10.4 27 -11.6C22 -9.4 18 -7.6 13 -6.6C9 -6.6 4 -7.6 -1 -7.2Z',
  },
} as const

export type Bone = keyof typeof BONES

const GLUTES = 'M-2.6 -5.6C2 -6.6 5 -5.2 8 -4.4C7 -1 2 1.6 -3.4 .4C-5 -1.6 -4.4 -4.4 -2.6 -5.6Z'

/** Each muscle, on the bone it is drawn on. */
const MUSCLES: Partial<Record<Bone, Partial<Record<Muscle, string>>>> = {
  thigh: {
    GLUTES: 'M-3 5C-5.6 3 -5.4 -1.6 -3 -4.2C0 -2.6 3 .6 4.4 5.6C2 6 -1 6 -3 5Z',
    QUADS: 'M1 -5.3C8 -6 17 -5 23 -3.4C20 -.6 8 .2 2 -1.4Z',
    HAMSTRINGS: 'M2 1.6C9 .6 17 1 22.6 2.8C18 4.6 9 6 2 5Z',
  },
  shin: { CALVES: 'M1.6 1.6C6 1 11 1.6 15.4 3.4C11 5.4 5 5.8 1.6 3.8Z' },
  upperArm: {
    SIDE_DELT: 'M-2 -4C-5 -2 -5 2 -2 4C2 4.2 6 2.4 8.4 0C6 -3 2 -4.4 -2 -4Z',
    FRONT_DELT: 'M-1 -4.2C-4.4 -3.4 -4.6 -.4 -3.4 .6C1 1 6 -.6 9 -3.8C5 -4.4 2 -4.6 -1 -4.2Z',
    REAR_DELT: 'M-1 4.2C-4.4 3.4 -4.6 .4 -3.4 -.6C1 -1 6 .6 9 3.7C5 4.4 2 4.6 -1 4.2Z',
    BICEPS: 'M4.6 -4C9 -4.6 14 -3.8 17.4 -2.7C15.6 -.4 8 .2 5 -1.2Z',
    TRICEPS: 'M3.4 4.1C8 4.4 13 3.8 17.4 2.7C15.4 .4 7 -.2 3.8 1.2Z',
  },
  torso: {
    GLUTES,
    CHEST: 'M13.5 5.3C19 7.4 26.6 7.2 29.6 4.2C28 .6 20 0 14.5 2.4Z',
    BACK: 'M7 -4.3C13 -5.2 20 -6.6 26 -6C25.6 -1.8 17 .8 8 -.6Z',
  },
  pelvis: { GLUTES, ABS: 'M2 5C6 5.3 10 4.9 14.6 5C15.4 3 13 1.6 9 1.4C5 1.4 2.4 2.8 2 5Z' },
  ribs: { ABS: 'M-.4 5C2 5.8 4 6.4 6 6.6C7 4.6 5 2 2 1.5C-.6 1.4 -1.6 3.2 -.4 5Z' },
  wideTorso: {
    CHEST:
      'M18.6 -.6V-7C21 -8.4 24 -9.8 26.4 -9.6C28.4 -6.4 27.4 -2.6 26.2 -.6ZM18.6 .6V7C21 8.4 24 9.8 26.4 9.6C28.4 6.4 27.4 2.6 26.2 .6Z',
    BACK: 'M9 -.7C12 -5.4 16 -6.8 23.4 -8.8C23.6 -5 21 -1.6 19 -.7ZM9 .7C12 5.4 16 6.8 23.4 8.8C23.6 5 21 1.6 19 .7Z',
    REAR_DELT:
      'M23 -8.8C25.4 -10.6 28.4 -11 29.4 -8.4C28.6 -6.6 25.6 -6.4 23 -8.8ZM23 8.8C25.4 10.6 28.4 11 29.4 8.4C28.6 6.6 25.6 6.4 23 8.8Z',
  },
}

const FOOT =
  'M-3.6 -1C-4.4 2.4 -4 3.8 -2.6 3.8H9.4C10.6 3.8 10.4 2 8.6 1.2L2.4 -2A3 3 0 0 0 -3.6 -1Z'
const HEAD =
  'M-4.6 3.4C-6.6 -.4 -5.8 -7 .2 -7.2C4.8 -7.2 5.8 -4 5.6 -1.4L6.6 .8L5.5 1.4C5.6 4 5 5.4 2.6 5.4L1 5L.4 8H-4.2Z'

export interface Look {
  works?: readonly Muscle[]
  far?: boolean
  /** Swaps front and back, for the mirrored arm of a lifter seen from the front. */
  mirrored?: boolean
}

export function bone(name: Bone, from: Point, to: Point, look: Look = {}): Part {
  const { length, path } = BONES[name]
  const working = (look.far ? [] : (look.works ?? [])).flatMap((muscle) => {
    const drawn = MUSCLES[name]?.[muscle]
    return drawn ? [`<path d="${drawn}" fill="${WORKING}"/>`] : []
  })
  const svg = `<path d="${path}" fill="${look.far ? SKIN.far : SKIN.near}" ${OUTLINE}/>${working.join('')}`
  const dx = to.x - from.x
  const dy = to.y - from.y
  return {
    svg: look.mirrored ? `<g transform="scale(1 -1)">${svg}</g>` : svg,
    at: from,
    turn: Math.atan2(dy, dx) / RADIANS,
    stretch: Math.hypot(dx, dy) / length,
  }
}

export function piece(svg: string, at: Point, turn = 0): Part {
  return { svg, at, turn, stretch: 1 }
}

const outline = (path: string, far = false) =>
  `<path d="${path}" fill="${far ? SKIN.far : SKIN.near}" ${OUTLINE}/>`

interface Leg {
  knee: Point
  ankle: Point
  /** 0 is flat on the floor, positive points the toes down. */
  foot?: number
}

interface Arm {
  elbow: Point
  hand: Point
}

export interface SidePose extends Leg, Arm {
  hip: Point
  shoulder: Point
  head: Point
  /** 0 looks straight ahead, 90 at the floor, -90 at the ceiling. */
  gaze?: number
  /** Where the spine bends, for the few lifts that bend it. */
  waist?: Point
  /** The other leg and arm, where they do something different. */
  farLeg?: Leg
  farArm?: Arm
}

/** Puts the far limbs a little up and forward, so both sides of the body show. */
const behind = (at: Point) => shift(at, 2.6, -1.2)

/** The lifter from the side, in the order things overlap, so equipment can go in between. */
export function sideView(pose: SidePose, works: readonly Muscle[]) {
  const { hip, shoulder, head, waist } = pose
  const farLeg = pose.farLeg ?? {
    knee: behind(pose.knee),
    ankle: behind(pose.ankle),
    foot: pose.foot,
  }
  const farArm = pose.farArm ?? { elbow: behind(pose.elbow), hand: behind(pose.hand) }
  const far = { far: true }

  return {
    far: [
      piece(outline(FOOT, true), farLeg.ankle, farLeg.foot),
      bone('shin', farLeg.knee, farLeg.ankle, far),
      bone('thigh', behind(hip), farLeg.knee, far),
      bone('forearm', farArm.elbow, farArm.hand, far),
      bone('upperArm', behind(shoulder), farArm.elbow, far),
    ],
    near: [
      piece(outline(FOOT), pose.ankle, pose.foot),
      bone('shin', pose.knee, pose.ankle, { works }),
      piece(outline(HEAD), head, pose.gaze),
      ...(waist
        ? [bone('pelvis', hip, waist, { works }), bone('ribs', waist, shoulder, { works })]
        : [bone('torso', hip, shoulder, { works })]),
      bone('thigh', hip, pose.knee, { works }),
    ],
    arm: [
      bone('upperArm', shoulder, pose.elbow, { works }),
      bone('forearm', pose.elbow, pose.hand),
    ],
  }
}

/** One side of a lifter seen from the front or the back. */
export interface HalfPose extends Leg, Arm {
  hip: Point
  shoulder: Point
  /** Not the side being trained. */
  resting?: boolean
}

export const mirror = (at: Point): Point => point(-at.x, at.y)

export interface WidePose {
  hip: Point
  neck: Point
  right: HalfPose
  /** Left out, it mirrors the right. */
  left?: HalfPose
}

const WIDE_FOOT = 'M-3 -1C-3.4 2 -4 3.8 -3.4 3.8H3.4C4 3.8 3.4 2 3 -1Z'
const WIDE_HEAD =
  'M-2.6 3H2.6V9H-2.6ZM-4.9 -2C-4.9 -9 4.9 -9 4.9 -2C4.9 2.6 2.6 5.6 0 5.6S-4.9 2.6 -4.9 -2Z'

/** The lifter from the front or the back. */
export function wideView({ hip, neck, right, left }: WidePose, works: readonly Muscle[]) {
  const other = left ?? {
    hip: mirror(right.hip),
    knee: mirror(right.knee),
    ankle: mirror(right.ankle),
    shoulder: mirror(right.shoulder),
    elbow: mirror(right.elbow),
    hand: mirror(right.hand),
  }
  const leg = (side: HalfPose, mirrored: boolean) => [
    piece(outline(WIDE_FOOT), side.ankle),
    bone('shin', side.knee, side.ankle, { mirrored }),
    bone('thigh', side.hip, side.knee, { mirrored }),
  ]
  const arm = (side: HalfPose, mirrored: boolean) => [
    bone('upperArm', side.shoulder, side.elbow, {
      works: side.resting ? [] : works,
      mirrored,
    }),
    bone('forearm', side.elbow, side.hand, { mirrored }),
  ]
  return {
    legs: [...leg(other, true), ...leg(right, false)],
    trunk: [
      piece(outline(WIDE_HEAD), shift(neck, 0, -10.5)),
      bone('wideTorso', hip, neck, { works }),
    ],
    arms: [...arm(other, true), ...arm(right, false)],
  }
}
