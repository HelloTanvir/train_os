import type { Muscle } from '@/lib/validation/domain'
import {
  LENGTH,
  bone,
  skin,
  wideFoot,
  between,
  elbow,
  knee,
  mirror,
  onTrunk,
  point,
  shift,
  sideView,
  step,
  wideView,
  type HalfPose,
  type Part,
  type Point,
} from './body'
import { type Demonstration, LIFTING_FIRST } from './draw'

/**
 * Exercises described as numbers instead of code.
 *
 * Most lifts are a body held one way while a few joints move, so a description says where each
 * joint is at the start and the end, and this works out the picture in between. Angles are the
 * ones `step` uses: 0 is straight up, 90 is forward, 180 is straight down.
 */

/** A number that holds still, or the values it passes through, evenly spaced along the rep. */
export type Track = number | readonly number[]
export type Spot = readonly [x: Track, y: Track]

export function track(values: Track, progress: number): number {
  if (typeof values === 'number') return values
  const along = progress * (values.length - 1)
  const index = Math.min(Math.floor(along), values.length - 2)
  return between(values[index] ?? 0, values[index + 1] ?? 0, along - index)
}

/** The values of a formula along the rep, for a path that is not a straight line. */
export const curve = (formula: (progress: number) => number): number[] =>
  Array.from({ length: 13 }, (_, index) => formula(index / 12))

export const spot = ([x, y]: Spot, progress: number): Point =>
  point(track(x, progress), track(y, progress))

/** How a leg is placed. The far one is placed from its own hip, unless it stands somewhere. */
type FreeLeg =
  | { ankle: Spot; fold?: 1 | -1 }
  /** Angles from the hip to the knee and from the knee to the ankle. */
  | {
      thigh: Track
      shin: Track
      /** Drawn lengths, shorter when the knee falls out toward the viewer. */
      thighLength?: Track
      shinLength?: Track
    }

type Legs =
  /** Built up from the floor: angles from the ankle to the knee and from the knee to the hip. */
  | { stand: Spot; shin: Track; thigh: Track }
  /** On the knees: angles from the knee to the hip and from the knee to the ankle. */
  | { kneel: Spot; thigh: Track; shin: Track }
  | ({ hip: Spot } & FreeLeg)
  /** Hanging from, or held up by, the shoulder. */
  | ({ shoulder: Spot } & FreeLeg)

type ArmPlan =
  /** Both joints placed outright, for an arm that swings toward the viewer. */
  | { elbow: Spot; hand: Spot; on?: 'floor' | 'shoulder' }
  /** Angles from the shoulder to the elbow and from the elbow to the hand. */
  | {
      upper: Track
      fore: Track
      upperLength?: Track
      foreLength?: Track
      /** Bends the hand away from the line of the forearm. */
      wrist?: Track
    }
  | {
      hand: Spot
      /**
       * What the hand's place is measured from. On the trunk it is so far up from the hip and so
       * far out to the front. On the head likewise, from its middle.
       */
      on?: 'floor' | 'shoulder' | 'trunk' | 'head'
      /** Which way the elbow points: 1 is behind a hanging arm. */
      fold?: 1 | -1
      /** Drawn lengths, shorter when the elbow comes out toward the viewer. */
      upperLength?: Track
      foreLength?: Track
    }

export interface Frame {
  p: number
  hip: Point
  shoulder: Point
  knee: Point
  ankle: Point
  farKnee: Point
  farAnkle: Point
  elbow: Point
  hand: Point
  farHand: Point
  lean: number
  head: Point
}

/** Equipment, in between the parts of the body it overlaps. */
export interface Layers {
  back?: Part[]
  /** Between the far limbs and the trunk. */
  far?: Part[]
  /** Between the trunk and the near arm. */
  mid?: Part[]
  front?: Part[]
}
export type Gear = (frame: Frame) => Layers

function layered(gear: readonly Gear[], frame: Frame): Required<Layers> {
  const layers = gear.map((each) => each(frame))
  return {
    back: layers.flatMap(({ back = [] }) => back),
    far: layers.flatMap(({ far = [] }) => far),
    mid: layers.flatMap(({ mid = [] }) => mid),
    front: layers.flatMap(({ front = [] }) => front),
  }
}

interface Basics {
  works: readonly Muscle[]
  tempo?: Demonstration['tempo']
  cycle?: number
  steps?: number
  view?: Demonstration['view']
  gear?: readonly Gear[]
}

export interface SideLift extends Basics {
  legs: Legs
  farLeg?: FreeLeg & { foot?: Track }
  /** How far the trunk leans forward. */
  lean: Track
  /** The lean of the ribs, when the spine bends. */
  ribs?: Track
  foot?: Track
  /** Added to where the head and the eyes would be by themselves. */
  nod?: Track
  look?: Track
  arm: ArmPlan
  farArm?: ArmPlan
  /** How far the shoulders come up toward the ears. */
  shrug?: Track
  /** How far the shoulder blades pull back. Below 0 they reach forward. */
  retract?: Track
  /** Draws the forearm first, where a folded one would hide the muscle. */
  upperArmOnTop?: boolean
}

const FAR = point(2.6, -1.2)

function placeArm(
  arm: ArmPlan,
  p: number,
  shoulder: Point,
  lean = 0,
  head = shoulder,
): { elbow: Point; hand: Point; wrist?: Point } {
  if ('elbow' in arm) {
    const from = arm.on === 'shoulder' ? shoulder : point(0, 0)
    const [elbowAt, hand] = [spot(arm.elbow, p), spot(arm.hand, p)]
    return { elbow: shift(from, elbowAt.x, elbowAt.y), hand: shift(from, hand.x, hand.y) }
  }
  const upperLength = track(arm.upperLength ?? LENGTH.upperArm, p)
  const foreLength = track(arm.foreLength ?? LENGTH.forearm, p)
  if ('upper' in arm) {
    const elbowAt = step(shoulder, track(arm.upper, p), upperLength)
    const fore = track(arm.fore, p)
    if ('wrist' in arm && arm.wrist !== undefined) {
      const wrist = step(elbowAt, fore, LENGTH.wrist)
      return { elbow: elbowAt, wrist, hand: step(wrist, fore + track(arm.wrist, p), LENGTH.palm) }
    }
    return { elbow: elbowAt, hand: step(elbowAt, fore, foreLength) }
  }
  const at = spot(arm.hand, p)
  const hand =
    arm.on === 'shoulder'
      ? shift(shoulder, at.x, at.y)
      : arm.on === 'trunk'
        ? onTrunk(shoulder, lean, at.x - LENGTH.torso, at.y)
        : arm.on === 'head'
          ? onTrunk(head, lean, at.x, at.y)
          : at
  return { hand, elbow: elbow(shoulder, hand, arm.fold ?? 1, upperLength, foreLength) }
}

function placeLeg(leg: FreeLeg, p: number, hip: Point) {
  if ('ankle' in leg) {
    const ankle = spot(leg.ankle, p)
    return { ankle, knee: knee(hip, ankle, leg.fold), foot: 0 }
  }
  const kneeAt = step(hip, track(leg.thigh, p), track(leg.thighLength ?? LENGTH.thigh, p))
  const shin = track(leg.shin, p)
  const ankle = step(kneeAt, shin, track(leg.shinLength ?? LENGTH.shin, p))
  return { knee: kneeAt, ankle, foot: shin - 180 }
}

function placeLegs(legs: Legs, p: number, hipUnder: (shoulder: Point) => Point) {
  if ('stand' in legs) {
    const ankle = spot(legs.stand, p)
    const kneeAt = step(ankle, track(legs.shin, p), LENGTH.shin)
    return { ankle, knee: kneeAt, hip: step(kneeAt, track(legs.thigh, p), LENGTH.thigh), foot: 0 }
  }
  if ('kneel' in legs) {
    const kneeAt = spot(legs.kneel, p)
    const shin = track(legs.shin, p)
    return {
      knee: kneeAt,
      hip: step(kneeAt, track(legs.thigh, p), LENGTH.thigh),
      ankle: step(kneeAt, shin, LENGTH.shin),
      foot: shin - 180,
    }
  }
  const hip = 'hip' in legs ? spot(legs.hip, p) : hipUnder(spot(legs.shoulder, p))
  return { hip, ...placeLeg(legs, p, hip) }
}

/** An exercise seen from the side, facing right. */
export function side(lift: SideLift): Demonstration {
  const { gear = [], ribs } = lift
  return {
    works: lift.works,
    tempo: lift.tempo ?? LIFTING_FIRST,
    cycle: lift.cycle,
    steps: lift.steps,
    view: lift.view,
    scene(p, works) {
      const lean = track(lift.lean, p)
      const upperLean = ribs === undefined ? lean : track(ribs, p)
      const { hip, foot, ...leg } = placeLegs(lift.legs, p, (shoulder) =>
        ribs === undefined
          ? step(shoulder, lean + 180, LENGTH.torso)
          : step(step(shoulder, upperLean + 180, LENGTH.ribs), lean + 180, LENGTH.pelvis),
      )
      const waist = ribs === undefined ? undefined : step(hip, lean, LENGTH.pelvis)
      const shoulder = waist ? step(waist, upperLean, LENGTH.ribs) : step(hip, lean, LENGTH.torso)
      const upright = Math.cos((upperLean * Math.PI) / 180)
      const head = step(
        shoulder,
        upperLean * 0.95 + 3 * upright + track(lift.nod ?? 0, p),
        LENGTH.head,
      )
      const gaze =
        upperLean * (1 - 0.5 * Math.max(0, upright)) +
        track(lift.nod ?? 0, p) +
        track(lift.look ?? 0, p)
      const armpit = step(
        step(shoulder, upperLean, track(lift.shrug ?? 0, p)),
        upperLean - 90,
        track(lift.retract ?? 0, p),
      )
      const arm = placeArm(lift.arm, p, armpit, upperLean, head)
      const farShoulder = shift(armpit, FAR.x, FAR.y)
      const farHip = shift(hip, FAR.x, FAR.y)
      const farArm = lift.farArm
        ? placeArm(lift.farArm, p, farShoulder, upperLean, shift(head, FAR.x, FAR.y))
        : {
            elbow: shift(arm.elbow, FAR.x, FAR.y),
            hand: shift(arm.hand, FAR.x, FAR.y),
            wrist: arm.wrist && shift(arm.wrist, FAR.x, FAR.y),
          }
      const footAt = lift.foot === undefined ? foot : track(lift.foot, p)
      const other = lift.farLeg && placeLeg(lift.farLeg, p, farHip)
      const farLeg = other
        ? {
            ...other,
            foot: lift.farLeg?.foot === undefined ? other.foot : track(lift.farLeg.foot, p),
          }
        : {
            knee: shift(leg.knee, FAR.x, FAR.y),
            ankle: shift(leg.ankle, FAR.x, FAR.y),
            foot: footAt,
          }
      const body = sideView(
        { hip, waist, shoulder, armpit, head, gaze, ...leg, foot: footAt, ...arm, farLeg, farArm },
        works,
      )
      const layers = layered(gear, {
        p,
        hip,
        shoulder,
        head,
        lean,
        ...leg,
        ...arm,
        farKnee: farLeg.knee,
        farAnkle: farLeg.ankle,
        farHand: farArm.hand,
      })
      return [
        ...layers.back,
        ...body.far,
        ...layers.far,
        ...body.near,
        ...layers.mid,
        ...(lift.upperArmOnTop ? body.arm.toReversed() : body.arm),
        ...layers.front,
      ]
    },
  }
}

interface WideLeg {
  knee: Spot
  ankle: Spot
}

/** For the arm on the right of the picture. Angles open outward: 180 hangs, 90 is out level. */
type WideArm =
  | { elbow: Spot; hand: Spot; on?: 'floor' | 'shoulder' }
  | { upper: Track; fore: Track; upperLength?: Track; foreLength?: Track }
  | {
      hand: Spot
      on?: 'floor' | 'shoulder'
      fold?: 1 | -1
      upperLength?: Track
      foreLength?: Track
    }

export interface WideLift extends Basics {
  hip: Spot
  /** How far the trunk leans to the right of the picture. */
  lean?: Track
  /** How far the hips tip with it. */
  tilt?: Track
  /** The trunk's drawn height, below 1 when it points partly at the viewer. */
  depth?: Track
  /** Where the head is from the base of the neck. */
  head?: Spot
  leg: WideLeg
  arm: WideArm
  /** How far the shoulders come up toward the ears. */
  shrug?: Track
  /** The limbs on the left, where they differ. Given as if they were on the right, then mirrored. */
  otherLeg?: WideLeg
  otherArm?: WideArm
  /** One side only is being trained. */
  rests?: 'arm' | 'leg'
  /** The arms pass behind the trunk, or the legs in front of it. */
  order?: 'legs in front' | 'arms behind'
}

/** An exercise seen from the front or the back. */
export function wide(lift: WideLift): Demonstration {
  const { gear = [] } = lift
  return {
    works: lift.works,
    tempo: lift.tempo ?? LIFTING_FIRST,
    cycle: lift.cycle,
    steps: lift.steps,
    view: lift.view,
    scene(p, works) {
      const hip = spot(lift.hip, p)
      const lean = track(lift.lean ?? 0, p)
      const tilt = track(lift.tilt ?? 0, p)
      const neck = step(hip, lean, LENGTH.torso * track(lift.depth ?? 1, p))
      const headSpot = lift.head && spot(lift.head, p)
      const head = headSpot ? shift(neck, headSpot.x, headSpot.y) : step(neck, lean, 10.5)

      const half = (flip: boolean): HalfPose => {
        const sign = flip ? -1 : 1
        const turned = (at: Point) => (flip ? mirror(at) : at)
        const leg = (flip && lift.otherLeg) || lift.leg
        const arm = (flip && lift.otherArm) || lift.arm
        // Worked out as if on the right, then mirrored.
        const drop = 2.6 - track(lift.shrug ?? 0, p)
        const shoulder = turned(step(step(neck, lean + 90, 10.6 * sign), lean + 180, drop))
        const { elbow: elbowAt, hand } = placeArm({ fold: -1, ...arm }, p, shoulder)
        return {
          hip: step(hip, tilt + 90, 4.6 * sign),
          knee: turned(spot(leg.knee, p)),
          ankle: turned(spot(leg.ankle, p)),
          shoulder: turned(shoulder),
          elbow: turned(elbowAt),
          hand: turned(hand),
          resting: flip && lift.rests === 'arm',
          restingLeg: flip && lift.rests === 'leg',
        }
      }
      const right = half(false)
      const left = half(true)
      const body = wideView({ hip, neck, head, tilt: lean, right, left }, works)
      const layers = layered(gear, {
        p,
        hip,
        shoulder: right.shoulder,
        knee: right.knee,
        ankle: right.ankle,
        elbow: right.elbow,
        hand: right.hand,
        farHand: left.hand,
        farKnee: left.knee,
        farAnkle: left.ankle,
        lean,
        head,
      })
      const { legs, trunk, arms } = body
      const limbs =
        lift.order === 'arms behind'
          ? [...legs, ...arms, ...layers.far, ...trunk, ...layers.mid]
          : lift.order === 'legs in front'
            ? [...layers.far, ...trunk, ...legs, ...layers.mid, ...arms]
            : [...legs, ...layers.far, ...trunk, ...layers.mid, ...arms]
      return [...layers.back, ...limbs, ...layers.front]
    },
  }
}

/** The same movement starting from its other end. */
export const reversed = (
  lift: Demonstration,
  tempo: Demonstration['tempo'] = { out: lift.tempo.back, back: lift.tempo.out },
): Demonstration => ({ ...lift, tempo, scene: (p, works) => lift.scene(1 - p, works) })

/** Shins and feet beside a bench, or a whole pair of legs, for a trunk seen end on. */
type EndLegs = 'beside' | 'standing' | 'seated' | 'hidden'

export interface EndLift extends Basics {
  /** How high the middle of the chest is. */
  height: Track
  /** How far the chest is to the right, when the weight shifts from hand to hand. */
  across?: Track
  /** Lying on the back. Otherwise the chest faces the floor. */
  faceUp: boolean
  legs: EndLegs
  arm: WideArm
  otherArm?: WideArm
  rests?: 'arm'
}

const CHEST_END = 'M-12 1C-13 -5 -7 -7.6 0 -6.8C7 -7.6 13 -5 12 1C11 6 6 7 0 7S-11 6 -12 1Z'
const CHEST_END_WORKING =
  'M-.6 -6.2C-6 -7 -11 -4.6 -11.4 -.6C-7 1 -3 .4 -.6 -1ZM.6 -6.2C6 -7 11 -4.6 11.4 -.6C7 1 3 .4 .6 -1Z'
const CHEST_END_BELOW =
  'M-.6 6.2C-5 6.4 -9.4 5.2 -10.8 1.4C-7 2 -3 2.4 -.6 3.4ZM.6 6.2C5 6.4 9.4 5.2 10.8 1.4C7 2 3 2.4 .6 3.4Z'
const CROWN = 'M-5 0A5 5.8 0 0 1 5 0A5 5.8 0 0 1 -5 0Z'

/** An exercise seen from past the head of someone lying or bent over, the trunk end on. */
export function endOn(lift: EndLift): Demonstration {
  const { gear = [], faceUp } = lift
  return {
    works: lift.works,
    tempo: lift.tempo ?? LIFTING_FIRST,
    cycle: lift.cycle,
    steps: lift.steps,
    view: lift.view ?? { width: 160 },
    scene(p, works) {
      const chest = point(track(lift.across ?? 0, p), track(lift.height, p))
      const half = (flip: boolean) => {
        const arm = (flip && lift.otherArm) || lift.arm
        const shoulder = shift(chest, flip ? 11 - 2 * chest.x : 11, faceUp ? -1 : 0)
        const placed = placeArm({ fold: -1, ...arm }, p, shoulder)
        const at = (place: Point) => (flip ? mirror(place) : place)
        const look = { works: flip && lift.rests ? [] : works, mirrored: flip }
        const hand = at(placed.hand)
        return {
          hand,
          elbow: at(placed.elbow),
          shoulder: at(shoulder),
          parts: [
            bone('wideUpperArm', at(shoulder), at(placed.elbow), look),
            bone('forearm', at(placed.elbow), hand, look),
          ],
        }
      }
      const [right, left] = [half(false), half(true)]
      const leg = (flip: boolean): Part[] => {
        const at = (x: number, y: number) => point(flip ? -x : x, y)
        const foot = (x: number) => wideFoot(at(x, -4))
        switch (lift.legs) {
          case 'beside':
            return [foot(15), bone('wideShin', at(13, -27), at(15, -4), { mirrored: flip })]
          case 'standing':
            return [
              foot(8),
              bone('wideShin', at(7.4, -28), at(8, -4), { mirrored: flip }),
              bone('wideThigh', at(5, -51), at(7.4, -28), { mirrored: flip }),
            ]
          case 'seated':
            return [
              foot(8),
              bone('wideShin', at(7.6, -28), at(8, -4), { mirrored: flip }),
              bone('wideThigh', at(5, -33), at(7.6, -28), { mirrored: flip }),
            ]
          case 'hidden':
            return []
        }
      }
      const above = faceUp ? 'CHEST' : 'BACK'
      const working = works.includes(above)
        ? CHEST_END_WORKING
        : works.includes('CHEST')
          ? CHEST_END_BELOW
          : undefined
      const layers = layered(gear, {
        p,
        hip: chest,
        shoulder: right.shoulder,
        knee: chest,
        ankle: chest,
        farKnee: chest,
        farAnkle: chest,
        elbow: right.elbow,
        hand: right.hand,
        farHand: left.hand,
        lean: 0,
        head: chest,
      })
      return [
        ...layers.back,
        ...leg(true),
        ...leg(false),
        ...layers.far,
        skin(CHEST_END, chest, working),
        ...layers.mid,
        skin(CROWN, shift(chest, 0, faceUp ? 1 : 2)),
        ...left.parts,
        ...right.parts,
        ...layers.front,
      ]
    },
  }
}
