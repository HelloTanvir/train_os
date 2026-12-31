import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Card, CardLabel } from '@/components/ledger/card'
import { BlockChanges } from '@/components/program/block-changes'
import { LiftProgress } from '@/components/program/lift-progress'
import { requireUser } from '@/lib/auth/guards'
import { getBlock, getLiftNames, getNextLoads, type StoredBlock } from '@/lib/db/block-review'
import { getCarriedSets } from '@/lib/db/carried-sets'
import { getActiveProgram, getNamedPainfulLifts, getPreviousBlock } from '@/lib/db/programs'
import { formatDate, joinNames } from '@/lib/format'
import { describeCarriedSets, MIN_WORKOUTS_TO_LEARN } from '@/lib/program/carry'
import { compareBlocks, reviewBlock, type BlockReview } from '@/lib/insights/block-review'

export const metadata: Metadata = { title: 'Block review · Ledger' }

/** What one block planned, what was done, what changed and why. The id is the block's root. */
export default async function BlockReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  const { id } = await params
  const [block, active] = await Promise.all([getBlock(user.id, id), getActiveProgram(user.id)])
  if (!block) notFound()

  const review = reviewBlock(block.review)
  // Only the block being run has a next weight: an older one's lifts have moved on since.
  const running = active?.rootProgramId === id ? active : null
  const [nextLoads, painfulNames, hasNamedLift, sets] = running
    ? await Promise.all([
        getNextLoads(user.id, user.unitPreference, running),
        getPreviousBlock(user.id, running).then(({ painfulIds }) => getLiftNames(painfulIds)),
        getNamedPainfulLifts(user.id).then((ids) => ids.length > 0),
        getCarriedSets(user.id, running).then(describeCarriedSets),
      ])
    : [new Map(), [], false, '']
  const isSoFar = review.sessions.left > 0

  return (
    <>
      <div className="border-line bg-ink sticky top-0 z-10 -mx-5 border-b px-5 pt-4 pb-2.5">
        <Link href="/program" className="text-dim text-xs">
          ← Program
        </Link>
        <h1 className="mt-1 text-xl font-extrabold tracking-[-0.02em]">{block.name}</h1>
        <p className="text-dim mt-0.5 text-[11px]">
          Started {formatDate(block.startedAt)}
          {isSoFar ? ' · so far' : ''}
        </p>
      </div>

      <div className="mt-4">
        <PlannedAndDone review={review} />

        <Card>
          <CardLabel>Main lifts</CardLabel>
          <LiftProgress lifts={review.lifts} nextLoads={nextLoads} unit={user.unitPreference} />
        </Card>

        <Card>
          <CardLabel>What changed and why</CardLabel>
          <BlockChanges changes={review.changes} />
        </Card>

        {running && (
          <Card>
            <CardLabel>What the next block takes from this one</CardLabel>
            <ul className="text-dim mt-1.5 space-y-2 text-[12.5px] leading-[1.55]">
              <li>Your weights. Each lift carries on from its last normal week.</li>
              <li>Your main lifts, where your equipment and split still allow them.</li>
              {painfulNames.length > 0 && (
                <li>
                  What hurt. {joinNames(painfulNames)} {painfulNames.length === 1 ? 'is' : 'are'}{' '}
                  left out unless there is nothing else for the same movement.
                  {hasNamedLift && (
                    <>
                      {' '}
                      If one feels fine again,{' '}
                      <Link href="/settings#painful-lifts" className="text-signal underline">
                        clear it in Settings
                      </Link>
                      .
                    </>
                  )}
                </li>
              )}
              <li>
                {sets
                  ? `How hard it felt. From your effort answers so far, smaller lifts would start with ${sets} against the standard plan, where they fit your time.`
                  : `How hard it felt. Your effort answers can change a muscle's smaller-lift sets once it has ${MIN_WORKOUTS_TO_LEARN} finished workouts. So far they change nothing.`}
              </li>
            </ul>
          </Card>
        )}

        {block.next && <NextBlock block={block} next={block.next} />}
      </div>
    </>
  )
}

function PlannedAndDone({ review }: { review: BlockReview }) {
  const { sessions, sets } = review
  const rest = [
    sessions.dropped > 0 && `${sessions.dropped} dropped`,
    sessions.missed > 0 && `${sessions.missed} not trained`,
    sessions.left > 0 && `${sessions.left} still to come`,
  ].filter(Boolean)

  return (
    <Card>
      <CardLabel>Planned and done</CardLabel>
      <dl className="mt-2 grid grid-cols-2 gap-3">
        <Figure label="Sessions" value={`${sessions.done} of ${sessions.planned}`} />
        <Figure
          label="Sets"
          value={sessions.done > 0 ? `${sets.done} of ${sets.asked}` : 'None yet'}
        />
      </dl>
      <p className="text-faint mt-2.5 text-[11px] leading-[1.5]">
        {rest.length > 0 && `Other sessions: ${rest.join(', ')}. `}
        Sets are counted in the sessions you finished, against what each one asked for after set
        changes and the deload.
      </p>
    </Card>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-dim text-[11px]">{label}</dt>
      <dd className="mt-0.5 font-mono text-lg font-semibold">{value}</dd>
    </div>
  )
}

function NextBlock({
  block,
  next,
}: {
  block: StoredBlock
  next: NonNullable<StoredBlock['next']>
}) {
  const lastPlan = block.review.versions.at(-1)
  if (!lastPlan) return null

  const change = compareBlocks(
    { days: lastPlan.days, constraints: block.constraints },
    next,
    block.painfulLifts,
  )
  const { total, repeated } = change.accessories
  const carried = describeCarriedSets(next.carried)

  const rows: [string, string][] = [
    ['Main lifts kept', joinNames(change.kept) || 'None'],
    ...(change.dropped.length > 0
      ? [['Main lifts gone', joinNames(change.dropped)] as [string, string]]
      : []),
    ...(change.added.length > 0
      ? [['Main lifts new', joinNames(change.added)] as [string, string]]
      : []),
    [
      'Smaller lifts',
      `${total - repeated} of ${total} are new. Ledger rotates them between blocks.`,
    ],
    ...(change.leftOut.length > 0
      ? [['Left out because they hurt', joinNames(change.leftOut)] as [string, string]]
      : []),
    ...(carried
      ? [
          ['Sets from your effort answers', `${carried}, against the standard plan.`] as [
            string,
            string,
          ],
        ]
      : []),
    [
      'Your settings',
      change.settings === null
        ? 'Not readable for one of these blocks.'
        : change.settings.join(' ') || 'Unchanged.',
    ],
  ]

  return (
    <Card>
      <CardLabel>How the next block differed</CardLabel>
      <dl className="mt-1">
        {rows.map(([label, value]) => (
          <div key={label} className="border-line border-b py-2.5 last:border-b-0">
            <dt className="text-[12.5px] font-semibold">{label}</dt>
            <dd className="text-dim mt-0.5 text-[12.5px] leading-[1.5]">{value}</dd>
          </div>
        ))}
      </dl>
      <Link
        href={`/program/blocks/${next.rootProgramId}`}
        className="text-signal mt-2 inline-block py-1.5 text-[12.5px] font-semibold"
      >
        See that block
      </Link>
    </Card>
  )
}
