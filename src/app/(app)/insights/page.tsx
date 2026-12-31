import type { Metadata } from 'next'
import Link from 'next/link'
import { AccountSheet } from '@/components/app/account-sheet'
import { AppHeader } from '@/components/app/app-header'
import { Card, CardLabel } from '@/components/ledger/card'
import { BodyWeight } from '@/components/insights/body-weight'
import { E1rmChart } from '@/components/insights/e1rm-chart'
import { requireUser } from '@/lib/auth/guards'
import { getBodyWeights } from '@/lib/db/body-weight'
import { getActualVolume, getTrendPoints } from '@/lib/db/insights'
import { getActiveProgram } from '@/lib/db/programs'
import { getProgramProgress } from '@/lib/db/sessions'
import { formatSets, humanise } from '@/lib/format'
import { toSeries } from '@/lib/insights/chart-series'
import { buildInsights, type InsightTone } from '@/lib/insights/insights'
import { liftsBodyWeight } from '@/lib/training/body-weight'
import { scheduleFor, trainingWeek } from '@/lib/program/schedule'

export const metadata: Metadata = { title: 'Progress · Ledger' }

const DAYS_IN_WEEK = 7

export default async function InsightsPage() {
  const user = await requireUser()
  const [program, bodyWeights] = await Promise.all([
    getActiveProgram(user.id),
    getBodyWeights(user.id),
  ])

  if (!program) {
    return (
      <>
        <AppHeader
          eyebrow="Nothing logged yet"
          title="Progress"
          action={<AccountSheet {...user} />}
        />
        <Card className="mt-4">
          <CardLabel>Nothing to read yet</CardLabel>
          <p className="text-dim mt-1.5 mb-3.5 text-[12.5px] leading-[1.55]">
            Build a plan and do a few workouts. Your strength on each main lift shows up here.
          </p>
          <Link
            href="/program"
            className="bg-signal text-signal-ink inline-flex w-full items-center justify-center rounded-lg px-4 py-3.5 text-[13px] font-extrabold tracking-[0.09em] uppercase"
          >
            Build my plan
          </Link>
        </Card>
        <BodyWeight entries={bodyWeights} unit={user.unitPreference} />
      </>
    )
  }

  const tracked = [
    ...new Map(
      program.days
        .flatMap((day) => day.slots)
        .filter((slot) => slot.role === 'ANCHOR')
        .map((slot) => [slot.exercise.id, slot.exercise]),
    ).values(),
  ]

  const [trends, actual, progress] = await Promise.all([
    getTrendPoints(
      user.id,
      tracked.map((exercise) => exercise.id),
      tracked.filter(({ slug }) => liftsBodyWeight(slug)).map(({ id }) => id),
    ),
    getActualVolume(user.id, DAYS_IN_WEEK),
    getProgramProgress(user.id, program.rootProgramId),
  ])
  const currentWeek = trainingWeek(scheduleFor(program, progress))

  const exercises = tracked.map((exercise) => ({
    exerciseId: exercise.id,
    name: exercise.name,
    ...(liftsBodyWeight(exercise.slug) && {
      bodyWeight: bodyWeights.length > 0 ? ('COUNTED' as const) : ('UNKNOWN' as const),
    }),
    points: trends.get(exercise.id) ?? [],
  }))

  const insights = buildInsights({
    exercises,
    report: program.report,
    currentWeek,
    totalWeeks: program.weeks,
  })

  return (
    <>
      <AppHeader
        eyebrow={`Week ${currentWeek} of ${program.weeks}`}
        title="Progress"
        action={<AccountSheet {...user} />}
      />

      <div className="mt-4">
        <Link
          href="/insights/workouts"
          className="bg-surface border-line mb-2.5 flex min-h-12 items-center justify-between rounded-[10px] border px-4 text-[14px] font-semibold"
        >
          Past workouts
          <span className="text-dim" aria-hidden>
            →
          </span>
        </Link>

        <Card>
          <CardLabel>What to know</CardLabel>
          <div className="mt-1">
            {insights.map((insight) => (
              <div
                key={insight.id}
                className="border-line flex gap-2.5 border-b py-2.5 last:border-b-0"
              >
                <span className={`mt-1.5 size-1.5 flex-none rounded-full ${dot(insight.tone)}`} />
                <div>
                  <h2 className="mb-0.5 text-[12.5px] font-semibold">{insight.title}</h2>
                  <p className="text-dim text-[11px] leading-[1.5]">{insight.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <E1rmChart series={toSeries(exercises)} unit={user.unitPreference} />
        </Card>

        <BodyWeight entries={bodyWeights} unit={user.unitPreference} />

        <Card>
          <CardLabel>Sets per muscle, last seven days</CardLabel>
          <p className="text-faint mt-1.5 text-[11px] leading-[1.5]">
            A lift counts as one set for its main muscle and half a set for the ones that help.
          </p>
          <div className="mt-3">
            {(program.report?.ledger.rows ?? []).map((row) => {
              const done = actual.get(row.muscle)?.total ?? 0
              const share = row.target > 0 ? Math.min((done / row.target) * 100, 100) : 0

              return (
                <div key={row.muscle} className="my-2.5">
                  <div className="mb-1 flex justify-between text-xs">
                    <span>{humanise(row.muscle)}</span>
                    <b className="text-dim font-mono text-[10.5px] font-normal">
                      {formatSets(done)} done / {formatSets(row.total)} planned
                    </b>
                  </div>
                  <div className="bg-raise h-[7px] overflow-hidden rounded-[4px]">
                    <div
                      className={`h-full rounded-[4px] ${done >= row.total ? 'bg-ok' : 'bg-signal'}`}
                      style={{ width: `${share}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      </div>
    </>
  )
}

function dot(tone: InsightTone): string {
  if (tone === 'ok') return 'bg-ok'
  if (tone === 'warn') return 'bg-warn'
  return 'bg-dim'
}
