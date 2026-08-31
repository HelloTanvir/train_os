import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { z } from 'zod'
import { coreExerciseSchema, type ValidatedCoreExercise } from './schema'

const CORE_DIR = join(dirname(fileURLToPath(import.meta.url)), 'core')

/**
 * Loads every canonical exercise from disk.
 *
 * Reads the directory rather than importing a barrel, so adding a lift is one new file and
 * nothing else. A barrel of fifty imports is a list that drifts from the directory it
 * describes, and the drift is silent.
 */
export async function loadCoreExercises(): Promise<ValidatedCoreExercise[]> {
  const files = readdirSync(CORE_DIR)
    .filter((file) => file.endsWith('.ts'))
    .sort()

  const exercises: ValidatedCoreExercise[] = []

  for (const file of files) {
    const loaded: unknown = await import(pathToFileURL(join(CORE_DIR, file)).href)
    const candidate = (loaded as { default?: unknown }).default

    const parsed = coreExerciseSchema.safeParse(candidate)
    if (!parsed.success) {
      throw new Error(`${file} is not valid core content.\n${z.prettifyError(parsed.error)}`)
    }

    const expectedSlug = file.replace(/\.ts$/, '')
    if (parsed.data.slug !== expectedSlug) {
      throw new Error(
        `${file} declares slug "${parsed.data.slug}". The slug is the upsert key, so it has ` +
          `to match the filename or a rename silently creates a second exercise.`,
      )
    }

    exercises.push(parsed.data)
  }

  const duplicates = exercises
    .map((e) => e.slug)
    .filter((slug, index, all) => all.indexOf(slug) !== index)

  if (duplicates.length > 0) {
    throw new Error(`Duplicate core slugs: ${duplicates.join(', ')}`)
  }

  return exercises
}
