import { z } from 'zod'
import { BUDGETED_MUSCLES, experienceSchema, PROGRAMMABLE_EQUIPMENT } from '@/lib/validation/domain'

const unique = <T>(values: readonly T[]) => new Set(values).size === values.length

/** Everything the user gets to decide, and nothing they should not have to. */
export const constraintsSchema = z.object({
  daysPerWeek: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]),
  sessionMinutes: z.union([z.literal(45), z.literal(60), z.literal(90)]),
  availableEquipment: z
    .array(z.enum(PROGRAMMABLE_EQUIPMENT))
    .min(1, 'Pick at least one thing you can train with.')
    .refine(unique, 'Duplicate equipment.'),
  priorityMuscles: z
    .array(z.enum(BUDGETED_MUSCLES))
    .max(2, 'Two priorities at most — a third means none of them are priorities.')
    .refine(unique, 'Duplicate priority muscle.'),
  experience: experienceSchema,
  /** Plans from before the choice existed always had them. */
  supersets: z.boolean().default(true),
  /** Three smaller lifts in turn. Means nothing without supersets. */
  trisets: z.boolean().default(false),
  dropSets: z.boolean().default(false),
  excludedExerciseIds: z.array(z.string().min(1)).refine(unique, 'Duplicate exclusion.'),
})

export type Constraints = z.infer<typeof constraintsSchema>

/** Below this the engine prefers cheaper lifts, because there is no room for expensive ones. */
export const SHORT_SESSION_MINUTES = 45

export function isShortSession(constraints: Constraints): boolean {
  return constraints.sessionMinutes <= SHORT_SESSION_MINUTES
}
