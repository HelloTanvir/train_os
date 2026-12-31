import type { Metadata } from 'next'
import Link from 'next/link'
import { button } from '@/components/ledger/button'
import { Card } from '@/components/ledger/card'
import { LocalDate } from '@/components/ledger/local-date'
import { requireUser } from '@/lib/auth/guards'
import { listWorkouts } from '@/lib/db/past-workouts'

export const metadata: Metadata = { title: 'Past workouts · Ledger' }

const PAGE_SIZE = 30

export default async function PastWorkoutsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const user = await requireUser()
  const { show } = await searchParams
  const wanted = Number(show)
  const size = Number.isInteger(wanted) && wanted > PAGE_SIZE ? Math.min(wanted, 5000) : PAGE_SIZE

  // One more than is shown, to know whether there are older ones.
  const found = await listWorkouts(user.id, size + 1)
  const workouts = found.slice(0, size)

  return (
    <>
      <div className="border-line bg-ink sticky top-0 z-10 -mx-5 border-b px-5 pt-4 pb-2.5">
        <Link href="/insights" className="text-dim text-xs">
          ← Progress
        </Link>
        <h1 className="mt-1 text-xl font-extrabold tracking-[-0.02em]">Past workouts</h1>
      </div>

      {workouts.length === 0 ? (
        <Card className="mt-4">
          <p className="text-dim text-[12.5px] leading-[1.55]">
            None yet. A workout shows up here once you finish it, and you can correct or delete it.
          </p>
        </Card>
      ) : (
        <ul className="mt-2">
          {workouts.map(({ id, dayName, startedAt, sets, lifts }) => (
            <li key={id} className="border-line border-b last:border-b-0">
              <Link
                href={`/insights/workouts/${id}`}
                className="flex min-h-14 items-center justify-between gap-3 py-2.5"
              >
                <span className="text-[14.5px] font-semibold">
                  {dayName}
                  <span className="text-dim block text-[12px] font-normal">
                    <LocalDate instant={startedAt.toISOString()} />
                  </span>
                </span>
                <span className="text-dim flex-none font-mono text-[12px]">
                  {lifts} {lifts === 1 ? 'lift' : 'lifts'} · {sets} {sets === 1 ? 'set' : 'sets'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {found.length > size && (
        <Link
          href={`/insights/workouts?show=${size + PAGE_SIZE}`}
          scroll={false}
          className={button({ variant: 'ghost', className: 'mt-3' })}
        >
          Show older
        </Link>
      )}
    </>
  )
}
