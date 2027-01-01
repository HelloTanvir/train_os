import type { Unit } from '@/lib/validation/domain'

/** Heaviest first. What a commercial gym keeps by the rack, not a list of every plate made. */
export const PLATES: Record<Unit, readonly number[]> = {
  KG: [25, 20, 15, 10, 5, 2.5, 1.25],
  LB: [45, 35, 25, 10, 5, 2.5],
}

/** The smallest plate, which every other one is a multiple of. Sums are counted in it. */
const PLATE_UNIT: Record<Unit, number> = { KG: 1.25, LB: 2.5 }

/** Bars to choose from. The first is the standard one, and the last few cover EZ and light bars. */
export const BARS: Record<Unit, readonly [number, ...number[]]> = {
  KG: [20, 15, 10, 7.5],
  LB: [45, 35, 25, 15],
}

export interface PlateLoad {
  /** One side of the bar, heaviest first. Empty for the bar on its own. */
  perSide: number[]
  /** What that comes to with the bar: the weight asked for, or the nearest lighter one. */
  total: number
}

/** Which sums one side can make, by how many of the smallest plate they come to. */
function sidesUpTo(units: number, sizes: readonly number[]): boolean[] {
  const canMake = [true]
  for (let sum = 1; sum <= units; sum += 1) {
    canMake.push(sizes.some((size) => canMake[sum - size] === true))
  }
  return canMake
}

/**
 * The plates for a total weight, bar included. Null when the bar alone is already heavier.
 *
 * Taking the heaviest plate that fits is not enough once sizes are missing: with only 25s and 20s,
 * 40 a side is two 20s, and starting with a 25 never gets there.
 */
export function platesFor(
  weight: number,
  bar: number,
  unit: Unit,
  plates: readonly number[] = PLATES[unit],
): PlateLoad | null {
  if (weight < bar) return null

  const smallest = PLATE_UNIT[unit]
  const sizes = plates.map((plate) => plate / smallest)
  const canMake = sidesUpTo(Math.floor((weight - bar) / 2 / smallest), sizes)
  const side = canMake.lastIndexOf(true)

  const perSide: number[] = []
  let left = side
  while (left > 0) {
    const size = sizes.find((plate) => canMake[left - plate])
    if (size === undefined) break
    perSide.push(size * smallest)
    left -= size
  }
  return { perSide, total: bar + side * smallest * 2 }
}

/**
 * Every weight these plates make up to `heaviest`, bar included, lightest first.
 *
 * Counted on the standard bar, and on the lighter ones only below it: which bar a lift uses is
 * known to the phone alone.
 */
export function barbellWeights(plates: readonly number[], unit: Unit, heaviest: number): number[] {
  const smallest = PLATE_UNIT[unit]
  const [standard] = BARS[unit]
  const sides = sidesUpTo(
    Math.floor((heaviest - standard) / 2 / smallest),
    plates.map((plate) => plate / smallest),
  ).flatMap((canMake, units) => (canMake ? [units * smallest * 2] : []))

  const weights = BARS[unit].flatMap((bar) =>
    sides.map((side) => bar + side).filter((weight) => bar === standard || weight < standard),
  )
  return [...new Set(weights)].sort((a, b) => a - b)
}
