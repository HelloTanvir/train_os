import type { Metadata } from 'next'
import Link from 'next/link'
import { ExerciseFlags } from '@/components/admin/exercise-flags'
import { Button } from '@/components/ledger/button'
import { requireContentAdmin } from '@/lib/auth/guards'
import { listAdminExercises } from '@/lib/db/admin-exercises'
import { humanise } from '@/lib/format'
import { adminExerciseSearchSchema } from '@/lib/validation/admin'
import {
  equipmentSchema,
  exerciseStatusSchema,
  guideDepthSchema,
  muscleSchema,
} from '@/lib/validation/domain'

export const metadata: Metadata = { title: 'Exercises · Admin' }

type Params = Record<string, string | string[] | undefined>

function hrefWith(current: Params, changes: Record<string, string | undefined>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries({ ...current, ...changes })) {
    if (typeof value === 'string' && value) params.set(key, value)
  }
  // Any filter change starts again at page one; keeping the number lands on an empty page.
  if (!('page' in changes)) params.delete('page')
  const query = params.toString()
  return query ? `/admin/exercises?${query}` : '/admin/exercises'
}

export default async function AdminExercisesPage({
  searchParams,
}: {
  searchParams: Promise<Params>
}) {
  await requireContentAdmin()

  const params = await searchParams
  const search = adminExerciseSearchSchema.parse(params)
  const { rows, total, page, pageCount } = await listAdminExercises(search)

  return (
    <div>
      <form method="get" className="mb-3 flex gap-2">
        <label htmlFor="admin-q" className="sr-only">
          Search exercises
        </label>
        <input
          id="admin-q"
          name="q"
          type="search"
          defaultValue={search.q ?? ''}
          placeholder="Search by name"
          className="bg-raise border-line text-bone placeholder:text-faint flex-1 rounded-lg border px-3 py-2.5 text-sm"
        />
        <Button type="submit" size="sm" className="w-auto">
          Search
        </Button>
        <Link href="/admin/exercises/new">
          <Button size="sm" variant="ghost" className="w-auto whitespace-nowrap">
            Add by hand
          </Button>
        </Link>
      </form>

      <div className="mb-3 flex flex-wrap gap-1.5">
        <FilterGroup
          label="Status"
          values={exerciseStatusSchema.options}
          active={search.status}
          params={params}
          field="status"
        />
        <FilterGroup
          label="Engine"
          values={['yes', 'no']}
          active={search.programmable}
          params={params}
          field="programmable"
        />
        <FilterGroup
          label="Depth"
          values={guideDepthSchema.options}
          active={search.depth}
          params={params}
          field="depth"
        />
        <FilterGroup
          label="Muscle"
          values={muscleSchema.options}
          active={search.muscle}
          params={params}
          field="muscle"
        />
        <FilterGroup
          label="Equipment"
          values={equipmentSchema.options}
          active={search.equipment}
          params={params}
          field="equipment"
        />
      </div>

      <p className="text-faint mb-2 text-[11px]">
        {total.toLocaleString()} matching · page {page} of {pageCount}
      </p>

      <ul>
        {rows.map((row) => (
          <li
            key={row.id}
            className="border-line flex flex-wrap items-center justify-between gap-2.5 border-b py-2.5"
          >
            <Link href={`/admin/exercises/${row.id}`} className="min-w-[180px] flex-1">
              <span className="block text-[13px]">{row.name}</span>
              <span className="text-faint mt-0.5 block text-[10px]">
                {humanise(row.primaryMuscle)} ·{' '}
                {row.movementPattern ? humanise(row.movementPattern) : 'no pattern'} ·{' '}
                {humanise(row.equipment)} ·{' '}
                {row.guideDepth ? `${humanise(row.guideDepth)} guide` : 'no guide'} ·{' '}
                {row.mediaCount} media
              </span>
            </Link>
            <ExerciseFlags
              exerciseId={row.id}
              status={row.status}
              isProgrammable={row.isProgrammable}
            />
          </li>
        ))}
      </ul>

      {pageCount > 1 && (
        <nav className="mt-4 flex items-center justify-between" aria-label="Pagination">
          {page > 1 ? (
            <Link href={hrefWith(params, { page: String(page - 1) })} className="text-[11.5px]">
              ← Previous
            </Link>
          ) : (
            <span className="text-faint text-[11.5px]">← Previous</span>
          )}
          <span className="text-faint font-mono text-[11px]">
            {page} / {pageCount}
          </span>
          {page < pageCount ? (
            <Link href={hrefWith(params, { page: String(page + 1) })} className="text-[11.5px]">
              Next →
            </Link>
          ) : (
            <span className="text-faint text-[11.5px]">Next →</span>
          )}
        </nav>
      )}
    </div>
  )
}

function FilterGroup({
  label,
  values,
  active,
  params,
  field,
}: {
  label: string
  values: readonly string[]
  active: string | undefined
  params: Params
  field: string
}) {
  return (
    <details className="border-line bg-raise rounded-md border px-2.5 py-1.5">
      <summary className="text-dim cursor-pointer list-none text-[10.5px]">
        {label}
        {active ? `: ${humanise(active)}` : ''}
      </summary>
      <div className="mt-2 flex max-w-[300px] flex-wrap gap-1.5">
        <Link href={hrefWith(params, { [field]: undefined })} className="text-faint text-[10.5px]">
          Any
        </Link>
        {values.map((value) => (
          <Link
            key={value}
            href={hrefWith(params, { [field]: value })}
            className={`text-[10.5px] ${active === value ? 'text-signal' : 'text-dim'}`}
          >
            {humanise(value)}
          </Link>
        ))}
      </div>
    </details>
  )
}
