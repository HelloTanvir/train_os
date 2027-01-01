import { z } from 'zod'
import { PLATES } from '@/lib/training/plates'
import type { Unit } from './domain'

export const MAX_DUMBBELLS = 100
const HEAVIEST_DUMBBELL = 500

/** Weights get typed in, so two decimals is as fine as a dumbbell is ever labelled. */
const dumbbellSchema = z.number().positive().max(HEAVIEST_DUMBBELL).multipleOf(0.01)

/** What a gym has, in the user's own unit. No dumbbells listed means the user has not said. */
export const gymWeightsSchema = (unit: Unit) =>
  z.object({
    dumbbells: z
      .array(dumbbellSchema)
      .max(MAX_DUMBBELLS)
      .transform((weights) => [...new Set(weights)].sort((a, b) => a - b)),
    plates: z
      .array(z.number())
      .min(1)
      .transform((sizes) => [...new Set(sizes)].sort((a, b) => b - a))
      .refine((sizes) => sizes.every((size) => PLATES[unit].includes(size))),
  })

export type GymWeights = z.infer<ReturnType<typeof gymWeightsSchema>>

/** Dumbbells from one weight to another. Null when that is not a list anyone could mean. */
export function dumbbellRange(from: number, to: number, step: number): number[] | null {
  const usable = [from, to].every((weight) => dumbbellSchema.safeParse(weight).success)
  if (!usable || to < from) return null
  if (from === to) return [from]
  if (!(step > 0)) return null

  // The slack is for steps such as 0.1, which floating point adds up to just short of the end.
  const steps = Math.floor((to - from) / step + 1e-9)
  if (steps + 1 > MAX_DUMBBELLS) return null
  return Array.from({ length: steps + 1 }, (_, index) => Number((from + index * step).toFixed(2)))
}
