import { z } from 'zod'

/**
 * The shared vocabulary of the domain, declared once. Prisma's enums mirror these member
 * names exactly so the mapping between database and engine is the identity function; the
 * test in `prisma-enum-parity.test.ts` fails if they ever drift apart.
 */

export const unitSchema = z.enum(['KG', 'LB'])
export type Unit = z.infer<typeof unitSchema>

/**
 * Equipment the engine is allowed to build a program from is the first five members
 * (see `PROGRAMMABLE_EQUIPMENT`). The rest exist so the library can describe an exercise
 * the user browses to or adds manually.
 */
export const equipmentSchema = z.enum([
  'BARBELL',
  'DUMBBELL',
  'MACHINE',
  'CABLE',
  'BODYWEIGHT',
  'KETTLEBELL',
  'BAND',
  'OTHER',
])
export type Equipment = z.infer<typeof equipmentSchema>

export const PROGRAMMABLE_EQUIPMENT = [
  'BARBELL',
  'DUMBBELL',
  'MACHINE',
  'CABLE',
  'BODYWEIGHT',
] as const satisfies readonly Equipment[]

/**
 * Every muscle the library can label. Only the twelve in `BUDGETED_MUSCLES` get a weekly
 * set budget and a row in the volume ledger — the others are trained incidentally and
 * showing them would be noise, not information.
 */
export const muscleSchema = z.enum([
  'CHEST',
  'BACK',
  'FRONT_DELT',
  'SIDE_DELT',
  'REAR_DELT',
  'BICEPS',
  'TRICEPS',
  'QUADS',
  'HAMSTRINGS',
  'GLUTES',
  'CALVES',
  'ABS',
  'TRAPS',
  'FOREARMS',
  'LOWER_BACK',
  'ADDUCTORS',
  'ABDUCTORS',
  'NECK',
])
export type Muscle = z.infer<typeof muscleSchema>

export const BUDGETED_MUSCLES = [
  'CHEST',
  'BACK',
  'FRONT_DELT',
  'SIDE_DELT',
  'REAR_DELT',
  'BICEPS',
  'TRICEPS',
  'QUADS',
  'HAMSTRINGS',
  'GLUTES',
  'CALVES',
  'ABS',
] as const satisfies readonly Muscle[]

export type BudgetedMuscle = (typeof BUDGETED_MUSCLES)[number]

/**
 * Slots are defined by movement pattern, never by exercise, so that a program can be
 * composed before any exercise is chosen. `*_STRETCH` patterns are the stretch-biased
 * variants §7.6 requires weekly coverage of.
 */
export const movementPatternSchema = z.enum([
  'HORIZONTAL_PRESS',
  'INCLINE_PRESS',
  'VERTICAL_PRESS',
  'HORIZONTAL_PULL',
  'VERTICAL_PULL',
  'LATERAL_RAISE',
  'REAR_DELT',
  'TRICEPS_PRESS',
  'TRICEPS_STRETCH',
  'CURL',
  'CURL_STRETCH',
  'SQUAT',
  'HINGE',
  'LUNGE',
  'KNEE_EXTENSION',
  'KNEE_FLEXION',
  'CALF',
  'ABS',
])
export type MovementPattern = z.infer<typeof movementPatternSchema>

export const slotRoleSchema = z.enum(['ANCHOR', 'SECONDARY', 'ISOLATION'])
export type SlotRole = z.infer<typeof slotRoleSchema>

export const experienceSchema = z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED'])
export type Experience = z.infer<typeof experienceSchema>

export const guideDepthSchema = z.enum(['FULL', 'CUES_ONLY', 'IMPORTED'])
export type GuideDepth = z.infer<typeof guideDepthSchema>
