import { type Part, type Point, piece, point } from './body'

const STEEL = { bright: '#b5aa9b', mid: '#6f665b', dark: '#4a4239' }
const PADDING = '#554a3e'

const RADIANS = Math.PI / 180
const ORIGIN = point(0, 0)

/** Something bolted to the floor. */
const fixed = (svg: string): Part => piece(svg, ORIGIN)

/** A barbell from its end. The bar is what matters, so the plate is see-through. */
export const barbell = (at: Point, radius = 12.8): Part =>
  piece(
    `<circle r="${radius}" fill="#2f2922" fill-opacity=".45" stroke="${STEEL.mid}" stroke-width="1.1"/><circle r="${radius * 0.62}" fill="none" stroke="${STEEL.dark}" stroke-width=".8"/><circle r="2.1" fill="${STEEL.bright}"/>`,
    at,
  )

/** A dumbbell held across the view. */
export const dumbbell = (at: Point, turn = 0): Part =>
  piece(
    `<rect x="-7" y="-3.8" width="4.6" height="7.6" rx="1.2" fill="#8a7f71"/><rect x="2.4" y="-3.8" width="4.6" height="7.6" rx="1.2" fill="#8a7f71"/><rect x="-3" y="-.9" width="6" height="1.8" fill="${STEEL.bright}"/>`,
    at,
    turn,
  )

/** A dumbbell from its end. */
export const dumbbellEnd = (at: Point): Part =>
  piece(
    `<circle r="4.6" fill="#8a7f71" stroke="#1d1916" stroke-width=".7"/><circle r="1.4" fill="${STEEL.bright}"/>`,
    at,
  )

export const handle = (at: Point): Part =>
  piece(`<circle r="2.4" fill="${STEEL.bright}" stroke="#1d1916" stroke-width=".7"/>`, at)

/** The padded roller that shins and ankles push against. */
export const roller = (at: Point): Part =>
  piece(`<circle r="3.4" fill="${PADDING}" stroke="${STEEL.mid}"/>`, at)

const LINK = 10

/** A straight run between two points, one or both of which move. */
export function link(from: Point, to: Point, thickness: number, colour: string): Part {
  const dx = to.x - from.x
  const dy = to.y - from.y
  return {
    svg: `<path d="M0 ${-thickness / 2}H${LINK}V${thickness / 2}H0Z" fill="${colour}"/>`,
    at: from,
    turn: Math.atan2(dy, dx) / RADIANS,
    stretch: Math.hypot(dx, dy) / LINK,
  }
}

export const cable = (from: Point, to: Point) => link(from, to, 0.7, STEEL.bright)
export const lever = (from: Point, to: Point) => link(from, to, 2.4, STEEL.mid)

export const pulley = (at: Point): Part => piece(`<circle r="3.4" fill="${STEEL.mid}"/>`, at)

/** A machine's uprights and rails, as an SVG path. */
export const frame = (path: string): Part =>
  fixed(
    `<path d="${path}" fill="none" stroke="${STEEL.dark}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  )

/** A cushion between two points. Moves with whatever `at` it is given. */
export const pad = (from: Point, to: Point, thickness = 4.6, at = ORIGIN): Part => {
  const r = (value: number) => Number(value.toFixed(1))
  return piece(
    `<path d="M${r(from.x)} ${r(from.y)}L${r(to.x)} ${r(to.y)}" stroke="${PADDING}" stroke-width="${thickness}" stroke-linecap="round"/>`,
    at,
  )
}

/** Something to stand on, from the floor up. */
export const block = (left: number, right: number, height: number): Part =>
  fixed(
    `<rect x="${left}" y="${-height}" width="${right - left}" height="${height}" rx="1" fill="${STEEL.dark}"/>`,
  )

/** A barbell seen along its length, from the front or the back. */
export const longBar = (at: Point, half = 44, turn = 0, radius = 11): Part =>
  piece(
    `<path d="M${-half - 5} 0H${half + 5}" stroke="${STEEL.bright}" stroke-width="1.8"/>${[
      -half,
      half,
    ]
      .map(
        (x) =>
          `<rect x="${x - 2}" y="${-radius}" width="4" height="${radius * 2}" rx="1.4" fill="${STEEL.mid}" stroke="#1d1916" stroke-width=".6"/>`,
      )
      .join('')}`,
    at,
    turn,
  )

/** A short bar or handle seen along its length. */
export const grip = (at: Point, half = 5, turn = 0): Part =>
  piece(
    `<path d="M${-half} 0H${half}" stroke="${STEEL.bright}" stroke-width="2.2" stroke-linecap="round"/>`,
    at,
    turn,
  )

/** A weight plate held flat to the viewer. */
export const plate = (at: Point, radius = 9): Part =>
  piece(
    `<circle r="${radius}" fill="${STEEL.mid}" stroke="#1d1916" stroke-width=".7"/><circle r="${radius * 0.66}" fill="none" stroke="${STEEL.dark}" stroke-width=".9"/><circle r="1.6" fill="#1d1916"/>`,
    at,
  )

/** A plate seen on its edge. */
export const plateEdge = (at: Point, turn = 0, radius = 9): Part =>
  piece(
    `<rect x="${-radius}" y="-1.6" width="${radius * 2}" height="3.2" rx="1.2" fill="${STEEL.mid}" stroke="#1d1916" stroke-width=".6"/>`,
    at,
    turn,
  )

/** Held by its handle, which is at the hand. Turned 0 it hangs straight down. */
export const kettlebell = (at: Point, turn = 0): Part =>
  piece(
    `<path d="M-3.4 5.5C-5 -1.6 5 -1.6 3.4 5.5" fill="none" stroke="${STEEL.mid}" stroke-width="1.8"/><circle cy="9.4" r="5.8" fill="${STEEL.mid}" stroke="#1d1916" stroke-width=".7"/>`,
    at,
    turn,
  )

/** An exercise ball, a medicine ball or a stone. */
export const ball = (at: Point, radius: number): Part =>
  piece(
    `<circle r="${radius}" fill="#5c5146" stroke="${STEEL.mid}" stroke-width=".9"/><path d="M${-radius * 0.55} ${-radius * 0.5}A${radius * 0.75} ${radius * 0.75} 0 0 1 ${radius * 0.1} ${-radius * 0.74}" fill="none" stroke="${STEEL.mid}" stroke-width="1"/>`,
    at,
  )

/** An elastic band: wider than a cable and a different colour. */
export const band = (from: Point, to: Point) => link(from, to, 1.5, '#a5583f')
export const chain = (from: Point, to: Point) => link(from, to, 1.9, STEEL.mid)
export const rope = (from: Point, to: Point, thickness = 1.5) =>
  link(from, to, thickness, '#8f7d62')

/** A moving straight bar with rounded weight, such as a log or a pad on a lever. */
export const beam = (from: Point, to: Point, thickness = 4.6) => link(from, to, thickness, PADDING)

/** A solid shape that stays where it is, or moves as a whole. */
export const solid = (path: string, at = ORIGIN, turn = 0): Part =>
  piece(
    `<path d="${path}" fill="${STEEL.dark}" stroke="${STEEL.mid}" stroke-width=".8"/>`,
    at,
    turn,
  )

/** A loaded sled on the floor, its near edge at `x`, lying away from the lifter. */
export const sled = (x: number, way: 1 | -1): Part =>
  solid(`M${x} -1h${34 * way}v-4h${-10 * way}v-14h${-3 * way}v14h${-21 * way}Z`)

/** What a band is fastened to, or stretched over: a short straight run that stays put. */
export const post = (x: number, top: number): Part => frame(`M${x - 9} -1H${x + 9}M${x} -1V${top}`)

/** A heavy bag on a chain from this point, hanging to the right of straight down when `turn` is below 0. */
export const punchbag = (at: Point, turn: number): Part =>
  piece(
    `<path d="M0 0V38" stroke="${STEEL.mid}" stroke-width="1.6"/><rect x="-9" y="38" width="18" height="58" rx="5" fill="#5c5146" stroke="${STEEL.mid}" stroke-width=".9"/>`,
    at,
    turn,
  )
