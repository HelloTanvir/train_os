import { z } from 'zod'

/**
 * Cues and mistakes are stored as JSON, so this is the boundary that gives them a type
 * again. Parsed on the way out of the database as well as on the way in: a column that
 * accepts arbitrary JSON is an untrusted input no matter who wrote it.
 */
export const guideCueSchema = z.object({
  label: z.string().trim().min(1),
  text: z.string().trim().min(1),
})

export const guideMistakeSchema = z.object({
  label: z.string().trim().min(1),
  why: z.string().trim().min(1),
  fix: z.string().trim().min(1),
})

export const exerciseGuideContentSchema = z.object({
  steps: z.array(z.string().trim().min(1)).default([]),
  cues: z.array(guideCueSchema).default([]),
  commonMistakes: z.array(guideMistakeSchema).default([]),
})

export type GuideCue = z.infer<typeof guideCueSchema>
export type GuideMistake = z.infer<typeof guideMistakeSchema>
export type ExerciseGuideContent = z.infer<typeof exerciseGuideContentSchema>
