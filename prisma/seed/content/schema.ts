import { z } from 'zod'
import { equipmentSchema, movementPatternSchema, muscleSchema } from '@/lib/validation/domain'

/**
 * The runtime contract for hand-authored content.
 *
 * The TypeScript type already describes the shape, but content is edited as content — by
 * hand, in fifty separate files — and the seed writes it straight into the database. Zod is
 * what makes a malformed guide a failed seed rather than a half-rendered detail sheet.
 */
const cueSchema = z.object({
  label: z.string().trim().min(1).max(40),
  text: z.string().trim().min(1),
})

const mistakeSchema = z.object({
  label: z.string().trim().min(1),
  why: z.string().trim().min(1),
  fix: z.string().trim().min(1),
})

const guideSchema = z.discriminatedUnion('depth', [
  z.object({
    depth: z.literal('FULL'),
    steps: z.array(z.string().trim().min(1)).min(5).max(6),
    cues: z.array(cueSchema).min(4).max(6),
    commonMistakes: z.array(mistakeSchema).min(2).max(4),
  }),
  z.object({
    depth: z.literal('CUES_ONLY'),
    cues: z.array(cueSchema).min(2).max(4),
  }),
])

export const coreExerciseSchema = z
  .object({
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slugs are lower-case words joined by hyphens.'),
    name: z.string().trim().min(1),
    movementPattern: movementPatternSchema,
    primaryMuscle: muscleSchema,
    secondaryMuscles: z.array(muscleSchema),
    equipment: equipmentSchema,
    fatigueCost: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    isUnilateral: z.boolean(),
    isStretchBiased: z.boolean().default(false),
    defaultRepRange: z.object({ low: z.int().min(1), high: z.int().min(1) }),
    guide: guideSchema,
  })
  .refine((e) => e.defaultRepRange.high >= e.defaultRepRange.low, {
    message: 'The top of the rep range must not be below the bottom.',
    path: ['defaultRepRange'],
  })
  .refine((e) => !e.secondaryMuscles.includes(e.primaryMuscle), {
    message: 'A muscle cannot be both the primary and a secondary — it would be counted twice.',
    path: ['secondaryMuscles'],
  })
  .refine((e) => new Set(e.secondaryMuscles).size === e.secondaryMuscles.length, {
    message: 'Duplicate secondary muscle.',
    path: ['secondaryMuscles'],
  })

export type ValidatedCoreExercise = z.infer<typeof coreExerciseSchema>
