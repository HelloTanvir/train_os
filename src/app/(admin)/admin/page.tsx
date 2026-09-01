import type { Metadata } from 'next'
import Link from 'next/link'
import { Card, CardLabel } from '@/components/ledger/card'
import { requireContentAdmin } from '@/lib/auth/guards'
import { getContentHealth } from '@/lib/db/admin-exercises'
import { db } from '@/lib/db/client'
import { humanise } from '@/lib/format'

export const metadata: Metadata = { title: 'Admin · Ledger' }

export default async function AdminOverviewPage() {
  await requireContentAdmin()

  const [total, published, programmable, fullGuides, health] = await Promise.all([
    db().exercise.count(),
    db().exercise.count({ where: { status: 'PUBLISHED' } }),
    db().exercise.count({ where: { isProgrammable: true } }),
    db().exerciseGuide.count({ where: { depth: 'FULL' } }),
    getContentHealth(),
  ])

  return (
    <div>
      <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Stat label="Exercises" value={total} />
        <Stat label="Published" value={published} />
        <Stat label="Programmable" value={programmable} />
        <Stat label="Full guides" value={fullGuides} />
      </div>

      <Card>
        <CardLabel>Content health</CardLabel>
        <p className="text-dim mt-1.5 text-[12.5px] leading-[1.55]">
          Programmable exercises with no hand-written guide or no media, ranked by how often the
          engine has actually put them in someone&rsquo;s program. Fixing the top of this list is
          worth more than fixing all of the rest.
        </p>

        {health.length === 0 ? (
          <p className="text-ok mt-3 text-[12.5px]">
            Everything the engine can pick has a guide and media.
          </p>
        ) : (
          <ul className="mt-3">
            {health.map((row) => (
              <li key={row.id}>
                <Link
                  href={`/admin/exercises/${row.id}`}
                  className="border-line flex items-center justify-between gap-2.5 border-b py-2.5"
                >
                  <span>
                    <span className="block text-[13px]">{row.name}</span>
                    <span className="text-faint mt-0.5 block text-[10px]">
                      {humanise(row.primaryMuscle)} · {humanise(row.equipment)} ·{' '}
                      {row.guideDepth ? `${humanise(row.guideDepth)} guide` : 'no guide'} ·{' '}
                      {row.mediaCount} media
                    </span>
                  </span>
                  <span className="text-dim flex-none font-mono text-[10.5px]">
                    {row.timesProgrammed} {row.timesProgrammed === 1 ? 'slot' : 'slots'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-surface border-line rounded-[10px] border p-3.5">
      <p className="text-dim text-[9.5px] font-semibold tracking-[0.14em] uppercase">{label}</p>
      <b className="mt-1 block font-mono text-xl tabular-nums">{value.toLocaleString()}</b>
    </div>
  )
}
