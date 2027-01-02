import { z } from 'zod'
import { budgetedMuscleSchema, movementPatternSchema, slotRoleSchema } from './domain'

/**
 * The engine's account of itself, as stored on the program.
 *
 * Parsed on the way out because it is JSON in a column: a program written by an older build
 * has to degrade to "no report" rather than crash the page it was meant to explain.
 */
const ledgerRowSchema = z.object({
  muscle: budgetedMuscleSchema,
  direct: z.number(),
  fractional: z.number(),
  total: z.number(),
  target: z.number(),
  floor: z.number(),
  ceiling: z.number(),
  isPriority: z.boolean(),
  isShort: z.boolean(),
  isOverCeiling: z.boolean(),
})

const shortfallSchema = z.object({
  muscle: budgetedMuscleSchema,
  missingSets: z.number(),
  reason: z.enum(['EQUIPMENT', 'TIME', 'DAYS']),
  explanation: z.string(),
  options: z.array(z.string()),
})

const noteSchema = z.object({
  kind: z.enum([
    'EXPERIENCE',
    'PRIORITY_TRADE',
    'CARRIED',
    'REDISTRIBUTED',
    'UNCOVERED',
    'SHORTFALL',
    'ALL_CLEAR',
  ]),
  text: z.string(),
})

/**
 * The generation-time facts a shortfall's reason depends on. Kept so that a later change to
 * the block — rotating accessories, say — can recompute the ledger without losing the
 * distinction between "the clock cut this" and "there was never a slot for it".
 */
const uncoveredSchema = z.object({
  dayIndex: z.number(),
  pattern: movementPatternSchema,
  role: slotRoleSchema,
})

const trimmedSchema = z.object({
  dayIndex: z.number(),
  exerciseName: z.string(),
  pattern: movementPatternSchema,
  role: slotRoleSchema,
})

export const programReportSchema = z.object({
  splitName: z.string(),
  splitRationale: z.string(),
  estimatedMinutesPerDay: z.array(z.number()),
  ledger: z.object({ rows: z.array(ledgerRowSchema), shortfalls: z.array(shortfallSchema) }),
  notes: z.array(noteSchema),
  uncovered: z.array(uncoveredSchema).default([]),
  trimmed: z.array(trimmedSchema).default([]),
  /** Weekly sets the block runs above or below standard, from feedback on the blocks before. */
  carried: z.partialRecord(budgetedMuscleSchema, z.number().int()).default({}),
  /** Lifts the user chose to replace in this version. They were not replaced because they hurt. */
  swappedOut: z.array(z.string()).optional(),
})

export type ProgramReport = z.infer<typeof programReportSchema>

export function parseProgramReport(value: unknown): ProgramReport | null {
  const parsed = programReportSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}
