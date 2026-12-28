'use server'

import { revalidatePath } from 'next/cache'
import { requireUser } from '@/lib/auth/guards'
import {
  deleteImportedHistory,
  findLiftChoices,
  importWorkouts,
  type LiftChoices,
} from '@/lib/db/history'
import { historyImportSchema, liftNamesSchema, type HistoryImport } from '@/lib/validation/history'

export async function findLiftChoicesAction(names: string[]): Promise<LiftChoices | null> {
  await requireUser()
  const parsed = liftNamesSchema.safeParse(names)
  return parsed.success ? findLiftChoices(parsed.data) : null
}

export type ImportResult = { error: null; saved: number } | { error: string }

/** One batch. Sending any of them again is harmless, so a failed import is retried whole. */
export async function importHistoryAction(batch: HistoryImport): Promise<ImportResult> {
  const user = await requireUser()
  const parsed = historyImportSchema.safeParse(batch)
  if (!parsed.success) return { error: 'Those workouts do not look right.' }

  const saved = await importWorkouts(user, parsed.data)
  revalidatePath('/settings')
  return { error: null, saved }
}

export async function deleteImportedHistoryAction(): Promise<void> {
  const user = await requireUser()
  await deleteImportedHistory(user.id)
  revalidatePath('/settings')
}
