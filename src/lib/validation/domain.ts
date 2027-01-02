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

/** The five the engine may build a program from. */
export type ProgrammableEquipment = (typeof PROGRAMMABLE_EQUIPMENT)[number]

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
 * variants every week has to cover.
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

export const jointSchema = z.enum(['KNEE', 'HIP', 'LOWER_BACK', 'SHOULDER', 'ELBOW', 'WRIST'])
export type Joint = z.infer<typeof jointSchema>

/** What the finish sheet's "Where?" can be answered with. */
export const JOINT_ANSWERS = [...jointSchema.options, 'UNSURE'] as const
export type JointAnswer = (typeof JOINT_ANSWERS)[number]

/** The columns that say how much a lift asks of each joint, 1 little to 3 a lot. */
export const JOINT_LOAD_FIELDS = [
  'kneeLoad',
  'hipLoad',
  'lowerBackLoad',
  'shoulderLoad',
  'elbowLoad',
  'wristLoad',
] as const
export type JointLoadField = (typeof JOINT_LOAD_FIELDS)[number]

export const JOINT_LOAD_FIELD: Record<Joint, JointLoadField> = {
  KNEE: 'kneeLoad',
  HIP: 'hipLoad',
  LOWER_BACK: 'lowerBackLoad',
  SHOULDER: 'shoulderLoad',
  ELBOW: 'elbowLoad',
  WRIST: 'wristLoad',
}

/** Null where nobody has scored the lift, which is not the same as gentle. */
export type JointLoads = Record<JointLoadField, number | null>

export const slotRoleSchema = z.enum(['ANCHOR', 'SECONDARY', 'ISOLATION'])
export type SlotRole = z.infer<typeof slotRoleSchema>

export const experienceSchema = z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED'])
export type Experience = z.infer<typeof experienceSchema>

export const guideDepthSchema = z.enum(['FULL', 'CUES_ONLY', 'IMPORTED'])
export type GuideDepth = z.infer<typeof guideDepthSchema>

export const roleSchema = z.enum(['SUPER_ADMIN', 'ADMIN', 'USER'])
export type Role = z.infer<typeof roleSchema>

export const userStatusSchema = z.enum(['ACTIVE', 'BLOCKED'])
export type UserStatus = z.infer<typeof userStatusSchema>

export const adminActionTypeSchema = z.enum(['BLOCK', 'UNBLOCK', 'DELETE', 'ROLE_CHANGE'])
export type AdminActionType = z.infer<typeof adminActionTypeSchema>

export const exerciseStatusSchema = z.enum(['DRAFT', 'PUBLISHED'])
export type ExerciseStatus = z.infer<typeof exerciseStatusSchema>

export const exerciseSourceSchema = z.enum(['CORE', 'IMPORTED', 'MANUAL'])
export type ExerciseSource = z.infer<typeof exerciseSourceSchema>

export const mediaKindSchema = z.enum(['LOOP', 'VIDEO', 'IMAGE'])
export type MediaKind = z.infer<typeof mediaKindSchema>

export const splitSchema = z.enum([
  'FULL_BODY_2',
  'FULL_BODY_3',
  'UPPER_LOWER_4',
  'BIGGER_ARMS_4',
  'LEGS_GLUTES_4',
  'MAIN_LIFTS_4',
  'UPPER_LOWER_PPL_5',
  'PPL_6',
])
export type Split = z.infer<typeof splitSchema>

/** The ready-made plan a block was built from. Kept in the block's constraints, not in a column. */
export const planSchema = z.enum(['BALANCED', 'BIGGER_ARMS', 'LEGS_GLUTES', 'MAIN_LIFTS'])
export type Plan = z.infer<typeof planSchema>

export const programStatusSchema = z.enum(['ACTIVE', 'ARCHIVED', 'COMPLETED'])
export type ProgramStatus = z.infer<typeof programStatusSchema>

export const sessionStatusSchema = z.enum(['IN_PROGRESS', 'COMPLETED', 'ABANDONED'])
export type SessionStatus = z.infer<typeof sessionStatusSchema>

/** The twelve muscles the volume ledger reports on. */
export const budgetedMuscleSchema = z.enum(BUDGETED_MUSCLES)
