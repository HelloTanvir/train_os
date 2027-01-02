import type { Metadata } from 'next'
import Link from 'next/link'
import { AccountSheet } from '@/components/app/account-sheet'
import { AppHeader } from '@/components/app/app-header'
import { TodayOffline } from '@/components/app/offline-copy'
import { Card, CardLabel } from '@/components/ledger/card'
import { SeriesFrame, SeriesMark } from '@/components/ledger/series'
import { WorkoutResult } from '@/components/insights/workout-result'
import { MissedBanner } from '@/components/session/missed-banner'
import { DoneToday, StartSessionButton } from '@/components/session/start-session'
import { humanise, joinNames } from '@/lib/format'
import { requireUser } from '@/lib/auth/guards'
import { getActiveProgram, getBlockBuiltAt } from '@/lib/db/programs'
import {
  findInProgressSession,
  getLastSession,
  getProgramProgress,
  getVolumeAdjustments,
} from '@/lib/db/sessions'
import { getWorkoutResult } from '@/lib/db/workout-result'
import { effectiveDay, effectiveSetCount } from '@/lib/program/effective'
import { groupSeries } from '@/lib/program/series'
import { hasDropSetsIn } from '@/lib/program/drop-sets'
import { effortText, weekPrescription } from '@/lib/program/progression'
import {
  daysBetween,
  isWeekStarted,
  missedSessionCount,
  nextScheduledSession,
  scheduleFor,
} from '@/lib/program/schedule'

export const metadata: Metadata = { title: 'Today · Ledger' }

export default async function TodayPage() {
  const user = await requireUser()
  const program = await getActiveProgram(user.id)

  if (!program)
    return (
      <NoProgram
        userId={user.id}
        displayName={user.displayName}
        account={<AccountSheet {...user} />}
      />
    )

  const [progress, lastSession, openSession, blockBuiltAt] = await Promise.all([
    getProgramProgress(user.id, program.rootProgramId),
    getLastSession(user.id),
    findInProgressSession(user.id),
    getBlockBuiltAt(program),
  ])

  const lastSessionAt = lastSession?.startedAt
  // The phone decides whether that was today, so anything it could call today is worked out.
  const daysSince = lastSessionAt ? daysBetween(lastSessionAt, new Date()) : 0
  const lastResult =
    lastSession && daysSince === 0 && (await getWorkoutResult(user.id, lastSession.id))
  const result = lastResult && (
    <div className="mt-3 empty:hidden">
      <WorkoutResult result={lastResult} unit={user.unitPreference} />
    </div>
  )

  const schedule = scheduleFor(program, progress)
  const next = nextScheduledSession(schedule)

  const finished = (
    <BlockFinished
      userId={user.id}
      rootProgramId={program.rootProgramId}
      account={<AccountSheet {...user} />}
      lastSessionAt={lastSessionAt?.toISOString()}
      result={result}
    />
  )
  if (!next) return finished

  const day = program.days.find((entry) => entry.id === next.programDayId)
  if (!day) return finished

  const week = weekPrescription(next.weekIndex, program.constraints.experience)
  const gap = {
    consecutiveMissed: lastSessionAt
      ? missedSessionCount({
          daysSinceLastSession: daysSince,
          daysPerWeek: program.constraints.daysPerWeek,
        })
      : 0,
    daysSinceLastSession: daysSince,
    isWeekStarted: isWeekStarted(schedule, next.weekIndex),
    isBlockNew: lastSessionAt !== undefined && blockBuiltAt > lastSessionAt,
  }
  // Days chosen with a new plan were not missed before it was built.
  const trainingSince = lastSessionAt && (gap.isBlockNew ? blockBuiltAt : lastSessionAt)

  // What this week asks for, not what the frozen block says: autoregulation first, then the
  // deload. Rendering targetSets directly meant the deload week prescribed exactly as much
  // work as the hardest week of the block.
  const adjustments = await getVolumeAdjustments(user.id, program.rootProgramId, next)
  const today = effectiveDay(day, next.weekIndex, adjustments)
  const totalSets = effectiveSetCount(today)
  const equipment = [...new Set(today.slots.map((slot) => slot.exercise.equipment))].filter(
    (item) => item !== 'BODYWEIGHT',
  )

  return (
    <>
      <AppHeader
        eyebrow={`Week ${next.weekIndex} of ${program.weeks} · workout ${next.dayIndex + 1} of ${program.days.length}`}
        title={day.name}
        action={<AccountSheet {...user} />}
      />

      <TodayOffline
        openSessionId={openSession?.id}
        next={{ programDayId: day.id, weekIndex: next.weekIndex }}
        userId={user.id}
      />

      <div className="mt-4">
        <MissedBanner
          gap={gap}
          trainingDays={user.trainingDays}
          trainingSince={trainingSince?.toISOString()}
          programDayId={day.id}
          weekIndex={next.weekIndex}
          userId={user.id}
        />

        <StartSessionButton
          programDayId={day.id}
          dayName={day.name}
          weekIndex={next.weekIndex}
          lastSessionAt={lastSessionAt?.toISOString()}
          planBuiltAt={blockBuiltAt.toISOString()}
          trainingDays={user.trainingDays}
          openSessionId={openSession?.id}
          userId={user.id}
          result={result}
        />

        <Card className="mt-3">
          <p className="text-[13.5px] font-semibold">
            {today.slots.length} lifts · {totalSets} sets · about{' '}
            {program.constraints.sessionMinutes} min
          </p>
          <p className="text-dim mt-1 text-[12.5px] leading-[1.5]">
            {today.isDeload && 'Easy week: half the sets at the same weights, so you recover. '}
            {effortText(week)}.
          </p>
          {equipment.length > 0 && (
            <p className="text-dim mt-1 text-[12.5px] leading-[1.5]">
              Equipment: {equipment.map((item) => humanise(item).toLowerCase()).join(', ')}.
            </p>
          )}

          <ul className="mt-2">
            {groupSeries(today.slots).map(({ name, lifts }) => (
              <li key={lifts[0]?.slot.id} className="border-line border-b last:border-b-0">
                <SeriesFrame name={name}>
                  {lifts.map(({ slot, mark }) => (
                    <Link
                      key={slot.id}
                      href={`/library/${slot.exercise.slug}?from=today`}
                      className="flex min-h-12 items-center gap-1 py-2"
                    >
                      <SeriesMark mark={mark} />
                      <span className="flex-1 text-[14.5px] font-semibold">
                        {slot.exercise.name}
                      </span>
                      <span className="text-dim font-mono text-[12.5px] whitespace-nowrap">
                        {slot.effectiveSets} × {slot.repRangeLow}-{slot.repRangeHigh}
                      </span>
                    </Link>
                  ))}
                </SeriesFrame>
              </li>
            ))}
          </ul>
          {hasDropSetsIn(next.weekIndex) && today.slots.some((slot) => slot.hasDropSet) && (
            <p className="text-dim mt-2 text-[11.5px] leading-[1.5]">
              Finish{' '}
              {joinNames(
                today.slots.filter((slot) => slot.hasDropSet).map((slot) => slot.exercise.name),
              )}{' '}
              with a drop set: straight after the last set, go about a quarter lighter and keep
              going.
            </p>
          )}
        </Card>
      </div>
    </>
  )
}

function NoProgram({
  userId,
  displayName,
  account,
}: {
  userId: string
  displayName: string
  account: React.ReactNode
}) {
  return (
    <>
      <AppHeader eyebrow="No plan yet" title={`Hello, ${displayName}`} action={account} />
      <TodayOffline userId={userId} />
      <Card className="mt-4">
        <CardLabel>Start here</CardLabel>
        <p className="text-dim mt-1.5 mb-3.5 text-[12.5px] leading-[1.55]">
          Answer five short questions and Ledger builds your plan: which lifts, how many sets and
          how heavy.
        </p>
        <Link
          href="/program"
          className="bg-signal text-signal-ink inline-flex w-full items-center justify-center rounded-lg px-4 py-3.5 text-[13px] font-extrabold tracking-[0.09em] uppercase"
        >
          Build my plan
        </Link>
      </Card>
    </>
  )
}

function BlockFinished({
  userId,
  rootProgramId,
  account,
  lastSessionAt,
  result,
}: {
  userId: string
  rootProgramId: string
  account: React.ReactNode
  lastSessionAt: string | undefined
  result: React.ReactNode
}) {
  return (
    <>
      <AppHeader eyebrow="Block complete" title="Nicely done" action={account} />
      <TodayOffline userId={userId} />
      <div className="mt-4">
        <DoneToday lastSessionAt={lastSessionAt}>{result}</DoneToday>
      </div>
      <Card>
        <CardLabel>Six weeks in the bank</CardLabel>
        <p className="text-dim mt-1.5 mb-3.5 text-[12.5px] leading-[1.55]">
          Every workout in this block is done. The next one keeps your main lifts and brings in some
          new smaller ones.
        </p>
        <Link
          href="/program/rebuild"
          className="bg-signal text-signal-ink inline-flex w-full items-center justify-center rounded-lg px-4 py-3.5 text-[13px] font-extrabold tracking-[0.09em] uppercase"
        >
          Build the next block
        </Link>
        <Link
          href={`/program/blocks/${rootProgramId}`}
          className="border-line text-dim mt-2.5 inline-flex w-full items-center justify-center rounded-lg border px-4 py-3.5 text-[13px] font-semibold"
        >
          What changed in this block
        </Link>
      </Card>
    </>
  )
}
