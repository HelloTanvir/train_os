import { Prisma } from '@/generated/prisma/client'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * The names Postgres reported for a failed unique constraint.
 *
 * Two shapes exist. Prisma's own engine puts field names or an index name in `meta.target`;
 * the pg driver adapter this app uses instead nests the real index name under
 * `meta.driverAdapterError.cause.constraint.index`. Both are read, because relying on the
 * adapter's shape alone would break silently the day it changes — and the tests over
 * provisionUser are what would catch that.
 */
function constraintNames(meta: unknown): string[] {
  if (!isRecord(meta)) return []
  const names: string[] = []

  const target = meta['target']
  if (typeof target === 'string') names.push(target)
  else if (Array.isArray(target)) names.push(...target.filter((t) => typeof t === 'string'))

  const cause = isRecord(meta['driverAdapterError']) ? meta['driverAdapterError']['cause'] : null
  const constraint = isRecord(cause) ? cause['constraint'] : null
  if (isRecord(constraint)) {
    const index = constraint['index']
    if (typeof index === 'string') names.push(index)
    const fields = constraint['fields']
    if (Array.isArray(fields)) names.push(...fields.filter((f) => typeof f === 'string'))
  }

  return names
}

/**
 * Whether a write failed because it collided with a unique constraint, optionally a
 * specific one named in `CONSTRAINTS`. Used where a race is expected and recoverable rather
 * than exceptional — two devices replaying the same offline set, two requests both trying to
 * claim the super-admin row.
 */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
    return false
  }
  if (constraint === undefined) return true
  return constraintNames(error.meta).includes(constraint)
}
