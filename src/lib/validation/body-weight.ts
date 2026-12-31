import { z } from 'zod'

const DAY_MS = 24 * 60 * 60 * 1000

/** In the user's own unit, like every weight. The day comes from the phone, whose clock is theirs. */
export const bodyWeightSchema = z.object({
  // A day's slack, because it is already tomorrow for some of the world.
  date: z.iso.date().refine((date) => new Date(date).getTime() <= Date.now() + DAY_MS),
  weight: z.number().min(20).max(1000),
})

export type BodyWeightInput = z.infer<typeof bodyWeightSchema>
