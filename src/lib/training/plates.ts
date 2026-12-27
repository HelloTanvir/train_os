import type { Unit } from '@/lib/validation/domain'

/** Heaviest first. What a commercial gym keeps by the rack, not a list of every plate made. */
const PLATES: Record<Unit, readonly number[]> = {
  KG: [25, 20, 15, 10, 5, 2.5, 1.25],
  LB: [45, 35, 25, 10, 5, 2.5],
}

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

/** The plates for a total weight, bar included. Null when the bar alone is already heavier. */
export function platesFor(weight: number, bar: number, unit: Unit): PlateLoad | null {
  if (weight < bar) return null

  const perSide: number[] = []
  let left = (weight - bar) / 2
  for (const plate of PLATES[unit]) {
    while (left >= plate) {
      perSide.push(plate)
      left -= plate
    }
  }

  return { perSide, total: weight - left * 2 }
}
