import { z } from 'zod'
import { equipmentSchema, movementPatternSchema, muscleSchema } from './domain'

/** Big enough to be worth scrolling, small enough to stay fast at nine hundred rows. */
export const LIBRARY_PAGE_SIZE = 30

/**
 * The library's URL is its state. Everything here is parsed from searchParams, which is why
 * each field tolerates rubbish rather than throwing — a hand-edited query string should
 * degrade to the default view, not to an error page.
 */
export const librarySearchSchema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  muscle: muscleSchema.optional().catch(undefined),
  equipment: equipmentSchema.optional().catch(undefined),
  pattern: movementPatternSchema.optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).default(1).catch(1),
})

export type LibrarySearch = z.infer<typeof librarySearchSchema>

export function parseLibrarySearch(params: Record<string, string | string[] | undefined>) {
  return librarySearchSchema.parse(params)
}

/** Rebuilds the query string with one field changed, so filters compose instead of resetting. */
export function libraryHref(current: LibrarySearch, changes: Partial<LibrarySearch>): string {
  const next = { ...current, ...changes }
  const params = new URLSearchParams()

  if (next.q) params.set('q', next.q)
  if (next.muscle) params.set('muscle', next.muscle)
  if (next.equipment) params.set('equipment', next.equipment)
  if (next.pattern) params.set('pattern', next.pattern)
  // Any filter change starts again at page one; keeping the page number would land the
  // user on an empty page more often than not.
  if (next.page > 1 && changes.page !== undefined) params.set('page', String(next.page))

  const query = params.toString()
  return query ? `/library?${query}` : '/library'
}
