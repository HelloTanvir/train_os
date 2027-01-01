import { z } from 'zod'
import { unitSchema } from './domain'

/** One set from another app. The limits are the ones a logged set has. */
export const importedSetSchema = z.object({
  /** As the other app wrote it. Kept even when it matches nothing here. */
  liftName: z.string().min(1).max(200),
  weight: z.number().min(0).max(2000),
  reps: z.int().min(1).max(200),
  /** Null when the other app did not record effort, which is not the same as none left. */
  rir: z.int().min(0).max(10).nullable(),
  isWarmup: z.boolean(),
  isDropSet: z.boolean().optional(),
})

export const importedWorkoutSchema = z.object({
  title: z.string().max(200),
  startedAt: z.date(),
  endedAt: z.date().nullable(),
  sets: z.array(importedSetSchema).min(1).max(500),
})
export type ImportedWorkoutInput = z.infer<typeof importedWorkoutSchema>

/** A long history goes up in pieces, so no single request or transaction is large. */
export const IMPORT_BATCH_SIZE = 200

export const historyImportSchema = z.object({
  unit: unitSchema,
  workouts: z.array(importedWorkoutSchema).min(1).max(IMPORT_BATCH_SIZE),
  /** Lift name in the file to Ledger exercise id. A name left out stays unmatched. */
  matches: z.record(z.string().max(200), z.string().max(100)),
})
export type HistoryImport = z.infer<typeof historyImportSchema>

export const liftNamesSchema = z.array(z.string().min(1).max(200)).max(2000)
