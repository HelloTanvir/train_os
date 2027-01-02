import { piece, point } from './body'
import type { Gear, Track } from './pose'

/**
 * Walking and running. The body stays in the middle of the picture and the floor goes by, so one
 * turn of the cycle is one step with each foot and then starts again without a jump.
 */

interface Path {
  /** Where the ankle is at twelve moments of the cycle, starting as the foot lands in front. */
  x: readonly number[]
  y: readonly number[]
  /** Above 0 the heel is up. */
  foot: readonly number[]
  /** How far the floor goes by in one turn. */
  ground: number
}

export const WALK: Path = {
  x: [14, 10, 6, 2, -2, -6, -10, -14, -12, -1, 9, 15],
  y: [-5, -4, -4, -4, -4, -4.4, -6, -9, -12, -10, -7.4, -6.6],
  foot: [-12, 0, 0, 0, 0, 4, 16, 32, 36, 14, -4, -16],
  ground: 48,
}
export const RUN: Path = {
  x: [9, 1, -8, -18, -24, -22, -12, 1, 13, 20, 20, 15],
  y: [-5, -4, -6, -11, -19, -28, -33, -32, -27, -21, -14, -8],
  foot: [-4, 0, 16, 44, 70, 84, 70, 44, 20, 0, -10, -8],
  ground: 96,
}

const turned = (values: readonly number[], late: number, back: boolean): number[] => {
  const size = values.length
  const at = (index: number) => values[(((index + late * size) % size) + size) % size] ?? 0
  return Array.from({ length: size + 1 }, (_, index) => at(back ? -index : index))
}

/** One foot. `late` is the part of the cycle it is behind by: half of it for the other foot. */
export const foot = (
  path: Path,
  late = 0,
  { at = 0, reach = 1, lift = 1, back = false } = {},
): { ankle: readonly [Track, Track]; foot: Track } => ({
  ankle: [
    turned(path.x, late, back).map((x) => at + x * reach),
    turned(path.y, late, back).map((y) => -4 + (y + 4) * lift),
  ],
  foot: turned(path.foot, late, back).map((angle) => angle * lift),
})

/** Something that swings once each way in a cycle, like an arm. */
export const swings = (from: number, to: number, late = 0): number[] =>
  Array.from(
    { length: 13 },
    (_, index) => from + ((to - from) * (1 + Math.cos((index / 12 + late) * 2 * Math.PI))) / 2,
  )
/** The body rises and falls with each of the two steps. */
export const bounce = (middle: number, by = 1): number[] =>
  Array.from({ length: 13 }, (_, index) => middle - by * Math.cos((index / 12) * 4 * Math.PI))

const GAP = 24
const MARKS = `<path d="${Array.from({ length: 17 }, (_, index) => `M${(index - 8) * GAP} 1.6h9`).join('')}" stroke="#4a4239" stroke-width="1.4" stroke-linecap="round"/>`
/** Marks on the floor going by, to the left when walking forward. */
export const passing =
  (path: Path, { back = false, height = 0 } = {}): Gear =>
  ({ p }) => ({ back: [piece(MARKS, point(path.ground * p * (back ? 1 : -1), -height))] })
