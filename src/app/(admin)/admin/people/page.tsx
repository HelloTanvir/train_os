import type { Metadata } from 'next'
import Link from 'next/link'
import { PersonActions } from '@/components/admin/person-actions'
import { Button } from '@/components/ledger/button'
import { Card, CardLabel } from '@/components/ledger/card'
import { requireSuperAdmin } from '@/lib/auth/guards'
import { listPeople, listRecentAdminActions } from '@/lib/db/admin-people'
import { humanise } from '@/lib/format'
import { peopleSearchSchema } from '@/lib/validation/admin'

export const metadata: Metadata = { title: 'People · Admin' }

const STALE_DAYS = 30

export default async function AdminPeoplePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await requireSuperAdmin()

  const params = await searchParams
  const search = peopleSearchSchema.parse(params)
  const [{ rows, total, page, pageCount }, audit] = await Promise.all([
    listPeople(search),
    listRecentAdminActions(),
  ])

  return (
    <div>
      <form method="get" className="mb-3 flex gap-2">
        <label htmlFor="people-q" className="sr-only">
          Search people
        </label>
        <input
          id="people-q"
          name="q"
          type="search"
          defaultValue={search.q ?? ''}
          placeholder="Search by name or email"
          className="bg-raise border-line text-bone placeholder:text-faint flex-1 rounded-lg border px-3 py-2.5 text-sm"
        />
        <Button type="submit" size="sm" className="w-auto">
          Search
        </Button>
      </form>

      <div className="mb-3 flex items-center gap-3">
        {search.stale ? (
          <Link href="/admin/people" className="text-signal text-[11px]">
            Showing accounts older than {search.stale} days with nothing logged — show everyone
          </Link>
        ) : (
          <Link href={`/admin/people?stale=${STALE_DAYS}`} className="text-dim text-[11px]">
            Sign-up is open, so spam turns up. Show accounts older than {STALE_DAYS} days that have
            never logged a session →
          </Link>
        )}
      </div>

      <p className="text-faint mb-2 text-[11px]">
        {total.toLocaleString()} {total === 1 ? 'account' : 'accounts'} · page {page} of {pageCount}
      </p>

      <ul>
        {rows.map((person) => (
          <li
            key={person.id}
            className="border-line flex flex-wrap items-center justify-between gap-2.5 border-b py-3"
          >
            <div className="min-w-[200px] flex-1">
              <p className="text-[13px]">{person.displayName}</p>
              <p className="text-faint mt-0.5 text-[10px]">
                {person.email} · {humanise(person.role)} · {person.sessionCount}{' '}
                {person.sessionCount === 1 ? 'session' : 'sessions'} · last seen{' '}
                {person.lastSeenAt.toISOString().slice(0, 10)}
              </p>
            </div>

            <PersonActions
              userId={person.id}
              email={person.email}
              role={person.role}
              status={person.status}
              isOwner={person.role === 'SUPER_ADMIN'}
            />
          </li>
        ))}
      </ul>

      <p className="text-faint mt-3 text-[11px] leading-[1.5]">
        Blocking keeps their history and locks them out. Deleting removes the account, every session
        with it and its sign-in — there is no undo.
      </p>

      <Card className="mt-5">
        <CardLabel>Recent moderation</CardLabel>
        {audit.length === 0 ? (
          <p className="text-dim mt-1.5 text-[12.5px]">Nothing yet.</p>
        ) : (
          <ul className="mt-1">
            {audit.map((entry) => (
              <li key={entry.id} className="border-line border-b py-2 last:border-b-0">
                <p className="text-[12px]">
                  {entry.actorEmail} {humanise(entry.action).toLowerCase()} {entry.targetEmail}
                </p>
                <p className="text-faint mt-0.5 text-[10px]">
                  {entry.createdAt.toISOString().slice(0, 16).replace('T', ' ')}
                  {entry.reason ? ` · ${entry.reason}` : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
