import { z } from 'zod'
import {
  BUDGETED_MUSCLES,
  experienceSchema,
  planSchema,
  PROGRAMMABLE_EQUIPMENT,
} from '@/lib/validation/domain'
import { canChoosePlan, daysOffered, PLANS } from './plans'

const unique = <T>(values: readonly T[]) => new Set(values).size === values.length

/** Everything the user gets to decide, and nothing they should not have to. */
const fieldsSchema = z.object({
  /** Every block from before there was a choice is the balanced one. */
  plan: planSchema.default('BALANCED'),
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

export const constraintsSchema = fieldsSchema.superRefine(
  ({ plan, daysPerWeek, experience }, context) => {
    const { name } = PLANS[plan]
    if (!daysOffered(plan).includes(daysPerWeek)) {
      const days = daysOffered(plan).join(' or ')
      context.addIssue({ code: 'custom', message: `${name} takes ${days} days a week.` })
    }
    if (!canChoosePlan(plan, experience)) {
      context.addIssue({
        code: 'custom',
        message: `${name} is for after your first 6 months. Balanced suits you better now.`,
      })
    }
  },
)

export type Constraints = z.infer<typeof constraintsSchema>

/** Below this the engine prefers cheaper lifts, because there is no room for expensive ones. */
export const SHORT_SESSION_MINUTES = 45

export function isShortSession(constraints: Constraints): boolean {
  return constraints.sessionMinutes <= SHORT_SESSION_MINUTES
}
