import type { Prisma } from '@/generated/prisma/client'
import { scriptDb } from '../../scripts/db'

/**
 * Fields an admin may have edited in the app, named exactly as they appear on Exercise.
 * `guide` and `media` stand for the whole related record rather than a column.
 */
export type ProvenanceField = keyof Prisma.ExerciseUpdateInput | 'guide' | 'media'

export interface ExistingExercise {
  id: string
  slug: string
  source: 'CORE' | 'IMPORTED' | 'MANUAL'
  editedFields: string[]
}

export async function readExistingExercises(): Promise<Map<string, ExistingExercise>> {
  const rows = await scriptDb.exercise.findMany({
    select: { id: true, slug: true, source: true, editedFields: true },
  })
  return new Map(rows.map((row) => [row.slug, row]))
}

/**
 * Whether the seed is allowed to touch this row at all.
 *
 * An exercise an admin created by hand is theirs. The seed did not put it there and has no
 * business rewriting it, however closely its name matches something in the dataset.
 */
export function seedMayWrite(existing: ExistingExercise | undefined): boolean {
  return existing === undefined || existing.source !== 'MANUAL'
}

/**
 * Strips the fields an admin has already changed.
 *
 * This is what makes the seed's promise real: re-running the seed refreshes what nobody has
 * touched and leaves the rest exactly as the admin left it. Without it, the second seed run
 * silently reverts every correction someone made in the panel — the kind of bug that is
 * only discovered weeks later, by which point the edits are gone.
 */
export function withoutEditedFields<T extends Record<string, unknown>>(
  data: T,
  editedFields: readonly string[],
): Partial<T> {
  if (editedFields.length === 0) return data

  const edited = new Set(editedFields)
  return Object.fromEntries(
    Object.entries(data).filter(([field]) => !edited.has(field)),
  ) as Partial<T>
}

export function mayWriteRelation(
  existing: ExistingExercise | undefined,
  relation: 'guide' | 'media',
): boolean {
  return seedMayWrite(existing) && !existing?.editedFields.includes(relation)
}
