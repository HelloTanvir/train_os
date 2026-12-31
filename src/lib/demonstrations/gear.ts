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
function link(from: Point, to: Point, thickness: number, colour: string): Part {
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
