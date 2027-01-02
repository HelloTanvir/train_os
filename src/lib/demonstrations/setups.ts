import { LENGTH, onTrunk, point, step, type Part, type Point } from './body'
import {
  barbell,
  cable,
  dumbbell,
  dumbbellEnd,
  frame,
  handle,
  lever,
  longBar,
  pad,
  pulley,
} from './gear'
import type { Frame, Gear, Spot } from './pose'

/** Ways to stand, sit and lie that many lifts share, and the equipment that goes with them. */

const DEGREES = 180 / Math.PI

export const STANDING = { stand: [0, -4], shin: 2, thigh: -1 } as const
export const SEATED = { hip: [-8, -29], thigh: 90, shin: 181 } as const
/** On the back on a flat bench, the head to the left. */
export const ON_BENCH = { hip: [28.4, -31.5], thigh: 82, shin: 194 } as const
export const ON_FLOOR = { hip: [14, -6], thigh: 42, shin: 138 } as const

const at = (spot: Spot): Point => point(Number(spot[0]), Number(spot[1]))

export const FLAT = -92
export const INCLINE = -52
export const DECLINE = -112
export const ON_INCLINE = { hip: [8, -28], thigh: 88, shin: 178 } as const
export const ON_DECLINE = { hip: [20, -46], thigh: 86, shin: 160 } as const
/** Chest down on a raised pad, the feet on the floor behind. */
export const CHEST_DOWN = { hip: [-8, -46], ankle: [-34, -6] } as const
export const CHEST_DOWN_LEAN = 50

/** The back pad just behind a lifter with this hip and lean. */
export const backrest = (hip: Spot, lean: number, top = 40): Part =>
  pad(onTrunk(at(hip), lean, -2, -8.2), onTrunk(at(hip), lean, top, -8.2))

export const flatBench: Gear = () => ({
  back: [frame('M-14 -1V-22M30 -1V-22'), pad(point(-16, -24.2), point(36, -24.2))],
})
/** The same bench from past the lifter's head. */
export const benchEnd: Gear = () => ({
  back: [frame('M0 -1V-22M-14 -1H14')],
  far: [pad(point(-9, -24), point(9, -24), 5)],
})
export const inclineBench: Gear = () => ({
  back: [
    frame('M6 -1V-18M-18 -1V-30M-24 -1H14'),
    pad(point(3, -20.4), point(18, -20.4)),
    backrest(ON_INCLINE.hip, INCLINE),
  ],
})
export const declineBench: Gear = () => ({
  back: [
    frame('M-14 -1V-24M30 -1V-38M-20 -1H46M40 -1V-28'),
    backrest([26, -43.6], DECLINE, 50),
    pad(point(38, -28), point(42, -28), 5),
  ],
})
/** A pad under the chest of someone leaning on it. */
export const chestPad =
  (hip: Spot = CHEST_DOWN.hip, lean = CHEST_DOWN_LEAN, from = 2, to = 30): Gear =>
  () => {
    const [low, high] = [onTrunk(at(hip), lean, from, 9), onTrunk(at(hip), lean, to, 10)]
    const middle = point((low.x + high.x) / 2, (low.y + high.y) / 2)
    return {
      back: [frame(`M${middle.x} ${middle.y}V-1M${middle.x - 14} -1H${middle.x + 14}`)],
      far: [pad(low, high)],
    }
  }
export const stool: Gear = () => ({
  back: [frame('M-8 -1V-20M-20 -1H12'), pad(point(-14, -21.2), point(6, -21.2))],
})
/** A seat with a back pad at this lean. */
export const chair =
  (lean = -5, top = 34): Gear =>
  (body) => ({ back: [...(stool(body).back ?? []), backrest(SEATED.hip, lean, top)] })
export const mat =
  (left: number, right: number): Gear =>
  () => ({ back: [pad(point(left, -0.4), point(right, -0.4), 1.6)] })

/** The same weight in each hand. */
export const inBothHands =
  (weight: (hand: Point, body: Frame) => Part): Gear =>
  (body) => ({ far: [weight(body.farHand, body)], front: [weight(body.hand, body)] })
/** One weight, in the near hand or in both hands together. */
export const inHand =
  (weight: (hand: Point, body: Frame) => Part): Gear =>
  (body) => ({ front: [weight(body.hand, body)] })

export const bar = (radius = 12.8) => inHand((hand) => barbell(hand, radius))
/** Palms up or down, a dumbbell points across the body and shows its end. */
export const dumbbells = inBothHands(dumbbellEnd)
export const oneDumbbell = inHand(dumbbellEnd)
/** Palms facing in, it shows its whole length, square to the forearm. */
export const forearmAngle = ({ elbow, hand }: Frame) =>
  Math.atan2(hand.y - elbow.y, hand.x - elbow.x) * DEGREES + 90
export const hammers: Gear = (body) => ({
  far: [dumbbell(body.farHand, forearmAngle(body))],
  front: [dumbbell(body.hand, forearmAngle(body))],
})
/** Held at the sides. */
export const hangingDumbbells = inBothHands((hand) => dumbbell(hand))

/** A cable from a pulley to the hand, with its post. */
export const pulled =
  (from: Point, post: string): Gear =>
  ({ hand }) => ({
    back: [frame(post)],
    mid: [cable(from, hand), pulley(from)],
    front: [handle(hand)],
  })
const post = (x: number, y: number, lift = 0) =>
  `M${x + Math.sign(x) * 10} -1V${y - lift}H${x}M${x + Math.sign(x) * 2} -1H${x + Math.sign(x) * 18}`
/** A cable from a pulley at this place, on a post behind it. */
export const cableFrom = (x: number, y: number): Gear => pulled(point(x, y), post(x, y))
/** A machine handle on a lever from this pivot. */
export const levered =
  (pivot: Point, post: string): Gear =>
  ({ hand }) => ({ back: [frame(post)], mid: [lever(pivot, hand)], front: [handle(hand)] })

/** The same cable on both sides, for a lifter seen from the front. */
export const cablesFrom =
  (x: number, y: number): Gear =>
  ({ hand, farHand }) => ({
    back: [
      frame(`M${-x} -1V-104M${x} -1V-104M${-x - 10} -1H${-x + 10}M${x - 10} -1H${x + 10}`),
      cable(point(-x, y), farHand),
      cable(point(x, y), hand),
      pulley(point(-x, y)),
      pulley(point(x, y)),
    ],
    front: [handle(farHand), handle(hand)],
  })
/** A bar across both hands, seen from the front. */
export const wideBar =
  (half = 44, radius = 11): Gear =>
  ({ hand, farHand }) => ({
    front: [longBar(point((hand.x + farHand.x) / 2, (hand.y + farHand.y) / 2), half, 0, radius)],
  })
/** Smith machine rails, with the bar in the hand. */
export const rails =
  (x: number, height = 112): Gear =>
  () => ({ back: [frame(`M${x} -1V${-height}M${x - 12} -1H${x + 12}`)] })

/** How far to lean so that what sits this far along the trunk, and this far out, is over `x`. */
export function leanOver(hip: Point, x: number, along: number = LENGTH.torso, front = 0): number {
  const reach = Math.hypot(along, front)
  return (
    Math.asin(Math.max(-1, Math.min(1, (x - hip.x) / reach))) * DEGREES -
    Math.atan2(front, along) * DEGREES
  )
}

/** The bar on the upper back, and the hands on it. */
export const backBar = ({ shoulder, lean }: Frame) => step(shoulder, lean - 78, 5.4)
export const barOnBack: Gear = (body) => ({ front: [barbell(backBar(body))] })
export const handsOnBackBar = {
  hand: [30, -3.8],
  on: 'trunk',
  fold: -1,
  upperLength: 14,
  foreLength: 12,
} as const
