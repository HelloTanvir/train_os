import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

/**
 * free-exercise-db, vendored under prisma/seed/data.
 *
 * Licence checked before use: yuhonas/free-exercise-db is released under the Unlicense — a
 * public domain dedication covering the JSON and the images alike — so redistributing the
 * data in this repository is permitted. Vendoring rather than fetching keeps the seed
 * reproducible and runnable without network access.
 */
export const sourceExerciseSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  force: z.enum(['static', 'pull', 'push']).nullable().optional(),
  level: z.enum(['beginner', 'intermediate', 'expert']),
  mechanic: z.enum(['isolation', 'compound']).nullable(),
  equipment: z.string().nullable(),
  primaryMuscles: z.array(z.string()),
  secondaryMuscles: z.array(z.string()),
  instructions: z.array(z.string()),
  category: z.string(),
  images: z.array(z.string()),
})

export type SourceExercise = z.infer<typeof sourceExerciseSchema>

const DATA_FILE = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'data',
  'free-exercise-db.json',
)

export function loadSourceExercises(): SourceExercise[] {
  const raw: unknown = JSON.parse(readFileSync(DATA_FILE, 'utf8'))
  const parsed = z.array(sourceExerciseSchema).safeParse(raw)

  if (!parsed.success) {
    throw new Error(
      `free-exercise-db.json does not match its schema.\n${z.prettifyError(parsed.error)}`,
    )
  }

  return parsed.data
}

/**
 * Where an imported image lives. The dataset ships them in the same public-domain
 * repository, served through jsDelivr rather than copied into this one — a hundred-odd
 * megabytes of demonstration photos does not belong in a git history, and they are
 * replaced by proper media as an admin uploads it.
 */
export function sourceImageUrl(relativePath: string): string {
  return `https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/${relativePath}`
}
