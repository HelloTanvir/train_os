import { z } from 'zod'
import type { ExerciseSource } from './domain'
import {
  equipmentSchema,
  exerciseStatusSchema,
  guideDepthSchema,
  movementPatternSchema,
  muscleSchema,
  roleSchema,
} from './domain'
import { guideCueSchema, guideMistakeSchema } from './guide'

export const ADMIN_PAGE_SIZE = 25

/** Tolerant of rubbish for the same reason the library search is: it comes from a URL. */
export const adminExerciseSearchSchema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  muscle: muscleSchema.optional().catch(undefined),
  equipment: equipmentSchema.optional().catch(undefined),
  pattern: movementPatternSchema.optional().catch(undefined),
  status: exerciseStatusSchema.optional().catch(undefined),
  depth: guideDepthSchema.optional().catch(undefined),
  programmable: z.enum(['yes', 'no']).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(2000).default(1).catch(1),
})

export type AdminExerciseSearch = z.infer<typeof adminExerciseSearchSchema>

/** Blank means nobody has scored the lift, and must not become a number. */
const jointLoadSchema = z.preprocess(
  (value) => (value === '' ? null : value),
  z.coerce.number().int().min(1).max(3).nullable(),
)

/**
 * What the admin exercise form accepts.
 *
 * A hand-added exercise is a first-class citizen: the same fields, the same validation, and
 * the engine can select it the moment it is published and programmable.
 */
export const exerciseFormSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lower-case words joined by hyphens.'),
    name: z.string().trim().min(1, 'It needs a name.').max(120),
    movementPattern: z.union([movementPatternSchema, z.literal('')]).transform((v) => v || null),
    primaryMuscle: muscleSchema,
    secondaryMuscles: z.array(muscleSchema).default([]),
    equipment: equipmentSchema,
    fatigueCost: z.coerce.number().int().min(1).max(3),
    kneeLoad: jointLoadSchema,
    hipLoad: jointLoadSchema,
    lowerBackLoad: jointLoadSchema,
    shoulderLoad: jointLoadSchema,
    elbowLoad: jointLoadSchema,
    wristLoad: jointLoadSchema,
    isUnilateral: z.boolean().default(false),
    isStretchBiased: z.boolean().default(false),
    defaultRepLow: z.coerce.number().int().min(1).max(100),
    defaultRepHigh: z.coerce.number().int().min(1).max(100),
    isProgrammable: z.boolean().default(false),
    status: exerciseStatusSchema,
  })
  .refine((value) => value.defaultRepHigh >= value.defaultRepLow, {
    message: 'The top of the rep range cannot be below the bottom.',
    path: ['defaultRepHigh'],
  })
  .refine((value) => !value.isProgrammable || value.movementPattern !== null, {
    message: 'The engine picks by movement pattern, so a programmable exercise needs one.',
    path: ['movementPattern'],
  })
  .refine((value) => !value.secondaryMuscles.includes(value.primaryMuscle), {
    message: 'A muscle cannot be both the target and an assister — it would be counted twice.',
    path: ['secondaryMuscles'],
  })

export type ExerciseFormInput = z.infer<typeof exerciseFormSchema>

/**
 * Whether an exercise's slug may still be changed.
 *
 * The slug is the seed's upsert key. Renaming a CORE or IMPORTED row means the next seed run
 * finds nothing at the old slug, takes its create branch, and inserts a second published,
 * programmable copy of the same exercise beside the renamed one. A hand-added exercise has no
 * such key to break, so it stays editable.
 */
export function slugIsEditable(source: ExerciseSource): boolean {
  return source === 'MANUAL'
}

export const guideFormSchema = z.object({
  depth: guideDepthSchema,
  steps: z.array(z.string().trim().min(1)).default([]),
  cues: z.array(guideCueSchema).default([]),
  commonMistakes: z.array(guideMistakeSchema).default([]),
})

export type GuideFormInput = z.infer<typeof guideFormSchema>

/** The two toggles the admin table flips inline. Narrow on purpose — see the action. */
export const exerciseFlagsSchema = z
  .object({
    status: exerciseStatusSchema.optional(),
    isProgrammable: z.boolean().optional(),
  })
  .refine((flags) => Object.keys(flags).length > 0, { message: 'Nothing to change.' })

export type ExerciseFlagsInput = z.infer<typeof exerciseFlagsSchema>

export const peopleSearchSchema = z.object({
  q: z.string().trim().max(120).optional().catch(undefined),
  role: roleSchema.optional().catch(undefined),
  /** The spam filter: signed up more than N days ago and never logged a session. */
  stale: z.coerce.number().int().min(1).max(365).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(2000).default(1).catch(1),
})

export type PeopleSearch = z.infer<typeof peopleSearchSchema>

export const roleChangeSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(['ADMIN', 'USER']),
})

export const deleteUserSchema = z.object({
  userId: z.string().min(1),
  /** Typed by hand, and it has to match the account's email exactly. */
  confirmation: z.string().min(1),
})
