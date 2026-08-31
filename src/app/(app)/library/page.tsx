import type { Metadata } from 'next'
import Link from 'next/link'
import { AccountSheet } from '@/components/app/account-sheet'
import { AppHeader } from '@/components/app/app-header'
import { LibrarySearchBox } from '@/components/library/library-search'
import { requireUser } from '@/lib/auth/guards'
import { listLibrary } from '@/lib/db/exercises'
import { humanise } from '@/lib/format'
import { BUDGETED_MUSCLES, PROGRAMMABLE_EQUIPMENT } from '@/lib/validation/domain'
import { libraryHref, parseLibrarySearch } from '@/lib/validation/library'

export const metadata: Metadata = { title: 'Library · Ledger' }

const CHIP = 'border-line text-dim rounded-full border px-2.5 py-1.5 text-[11px] whitespace-nowrap'
const CHIP_ON = 'border-signal text-signal'

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [user, params] = await Promise.all([requireUser(), searchParams])
  const search = parseLibrarySearch(params)
  const { rows, total, page, pageCount } = await listLibrary(search)

  return (
    <>
      <AppHeader
        eyebrow={`${total} exercise${total === 1 ? '' : 's'}`}
        title="Library"
        action={<AccountSheet {...user} />}
      />

      <div className="mt-4 space-y-3">
        <LibrarySearchBox search={search} />

        <FilterRow
          label="Muscle"
          options={BUDGETED_MUSCLES}
          active={search.muscle}
          href={(value) => libraryHref(search, { muscle: value, page: 1 })}
          clearHref={libraryHref(search, { muscle: undefined, page: 1 })}
        />
        <FilterRow
          label="Equipment"
          options={PROGRAMMABLE_EQUIPMENT}
          active={search.equipment}
          href={(value) => libraryHref(search, { equipment: value, page: 1 })}
          clearHref={libraryHref(search, { equipment: undefined, page: 1 })}
        />
      </div>

      {rows.length === 0 ? (
        <p className="text-dim mt-8 text-[12.5px] leading-[1.55]">
          Nothing matches that. Try a shorter search, or clear a filter.
        </p>
      ) : (
        <ul className="mt-4">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/library/${row.slug}`}
                className="border-line flex items-center justify-between gap-2.5 border-b py-3"
              >
                <span className="text-[13.5px]">
                  {row.name}
                  {row.hasFullGuide && (
                    <span className="text-signal ml-1.5 text-[9px] tracking-[0.08em]">FULL</span>
                  )}
                </span>
                <span className="text-faint text-[9.5px] tracking-[0.08em] uppercase">
                  {humanise(row.primaryMuscle)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {pageCount > 1 && (
        <nav className="mt-5 flex items-center justify-between" aria-label="Pagination">
          <PageLink href={libraryHref(search, { page: page - 1 })} disabled={page === 1}>
            ← Previous
          </PageLink>
          <span className="text-faint font-mono text-[11px]">
            {page} / {pageCount}
          </span>
          <PageLink href={libraryHref(search, { page: page + 1 })} disabled={page === pageCount}>
            Next →
          </PageLink>
        </nav>
      )}
    </>
  )
}

function FilterRow<T extends string>({
  label,
  options,
  active,
  href,
  clearHref,
}: {
  label: string
  options: readonly T[]
  active: T | undefined
  href: (value: T) => string
  clearHref: string
}) {
  return (
    <div>
      <p className="text-faint mb-1.5 text-[9.5px] font-semibold tracking-[0.14em] uppercase">
        {label}
      </p>
      <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1">
        <Link href={clearHref} className={`${CHIP} ${active ? '' : CHIP_ON}`}>
          Any
        </Link>
        {options.map((option) => (
          <Link
            key={option}
            href={href(option)}
            className={`${CHIP} ${active === option ? CHIP_ON : ''}`}
            aria-current={active === option ? 'true' : undefined}
          >
            {humanise(option)}
          </Link>
        ))}
      </div>
    </div>
  )
}

function PageLink({
  href,
  disabled,
  children,
}: {
  href: string
  disabled: boolean
  children: React.ReactNode
}) {
  if (disabled) {
    return <span className="text-faint text-[11.5px]">{children}</span>
  }
  return (
    <Link href={href} className="text-bone text-[11.5px]">
      {children}
    </Link>
  )
}
