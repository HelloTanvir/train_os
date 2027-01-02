import { piece, point, step, type Part, type Point } from './body'
import { link } from './gear'
import type { Frame, Gear } from './pose'

/**
 * Someone helping with a stretch or holding the other end. Drawn plain and dark, so the person
 * doing the exercise is still the one to look at.
 */

const SHADE = '#5d554c'

interface Partner {
  hip: Point
  /** How far the trunk leans to the right. */
  lean: number
  /** Knee and ankle of each leg. */
  legs: readonly (readonly [knee: Point, ankle: Point])[]
  /** What the hands hold on to. */
  holds: (frame: Frame) => readonly Point[]
}

const limb = (points: readonly Point[], thickness: number): Part =>
  piece(
    `<path d="M${points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}" fill="none" stroke="${SHADE}" stroke-width="${thickness}" stroke-linecap="round" stroke-linejoin="round"/>`,
    point(0, 0),
  )

export const partner =
  ({ hip, lean, legs, holds }: Partner): Gear =>
  (frame) => {
    const shoulder = step(hip, lean, 27)
    const head = step(shoulder, lean * 0.9, 11)
    return {
      back: [
        ...legs.map((leg) => limb([hip, ...leg], 6.4)),
        limb([hip, shoulder], 11),
        piece(`<circle r="6" fill="${SHADE}"/>`, head),
      ],
      front: holds(frame).map((hand) => link(shoulder, hand, 4.4, SHADE)),
    }
  }
