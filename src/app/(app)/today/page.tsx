import type { Metadata } from 'next'
import Link from 'next/link'
import { AccountSheet } from '@/components/app/account-sheet'
import { AppHeader } from '@/components/app/app-header'
import { TodayOffline } from '@/components/app/offline-copy'
import { Card, CardLabel } from '@/components/ledger/card'
import { MissedBanner } from '@/components/session/missed-banner'
import { StartSessionButton } from '@/components/session/start-session'
import { WeekStrip } from '@/components/program/week-strip'
import { requireUser } from '@/lib/auth/guards'
import { getActiveProgram } from '@/lib/db/programs'
import {
  findInProgressSession,
  getLastSessionDate,
  getProgramProgress,
  getVolumeAdjustments,
} from '@/lib/db/sessions'
import { humanise } from '@/lib/format'
import { effectiveDay, effectiveSetCount } from '@/lib/program/effective'
import { adviseOnMissedSessions } from '@/lib/program/missed'
import { weekPrescription } from '@/lib/program/progression'
import {
  daysBetween,
  isWeekStarted,
  missedSessionCount,
  nextScheduledSession,
  scheduleFor,
} from '@/lib/program/schedule'
import type { SlotRole } from '@/lib/validation/domain'

export const metadata: Metadata = { title: 'Today · Ledger' }

const ROLE_LABEL: Record<SlotRole, string> = {
  ANCHOR: 'Anchor · compound',
  SECONDARY: 'Secondary',
  ISOLATION: 'Isolation',
}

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

  const [progress, lastSessionAt, openSession] = await Promise.all([
    getProgramProgress(user.id, program.rootProgramId),
    getLastSessionDate(user.id),
    findInProgressSession(user.id),
  ])

  const schedule = scheduleFor(program, progress)
  const next = nextScheduledSession(schedule)

  const finished = (
    <BlockFinished
      userId={user.id}
      rootProgramId={program.rootProgramId}
      account={<AccountSheet {...user} />}
    />
  )
  if (!next) return finished

  const day = program.days.find((entry) => entry.id === next.programDayId)
  if (!day) return finished

  const week = weekPrescription(next.weekIndex, program.constraints.experience)
  const daysSince = lastSessionAt ? daysBetween(lastSessionAt, new Date()) : 0
  const advice = adviseOnMissedSessions({
    consecutiveMissed: lastSessionAt
      ? missedSessionCount({
          daysSinceLastSession: daysSince,
          daysPerWeek: program.constraints.daysPerWeek,
        })
      : 0,
    daysSinceLastSession: daysSince,
    isWeekStarted: isWeekStarted(schedule, next.weekIndex),
  })

  // What this week asks for, not what the frozen block says: autoregulation first, then the
  // deload. Rendering targetSets directly meant the deload week prescribed exactly as much
  // work as the hardest week of the block.
  const adjustments = await getVolumeAdjustments(user.id, program.rootProgramId, next)
  const today = effectiveDay(day, next.weekIndex, adjustments)
  const totalSets = effectiveSetCount(today)
  const paired = day.slots.find((slot) => slot.supersetGroup)

  return (
    <>
      <AppHeader
        eyebrow={`Week ${next.weekIndex} of ${program.weeks} · ${week.label}`}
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
          advice={advice}
          programDayId={day.id}
          weekIndex={next.weekIndex}
          userId={user.id}
        />

        <Card>
          <CardLabel>{program.name}</CardLabel>
          <WeekStrip currentWeek={next.weekIndex} experience={program.constraints.experience} />
          <p className="text-faint text-[11px] leading-[1.5]">
            Load stays, effort climbs. Week {program.weeks} halves the volume, then the next block
            rotates accessories.
          </p>
        </Card>

        <Card>
          <CardLabel>
            Today · {totalSets} sets · ~{program.constraints.sessionMinutes} min
          </CardLabel>
          {today.isDeload && (
            <p className="text-signal mt-1.5 text-[11px] leading-[1.5]">
              Deload week. Volume is halved and the loads stay exactly where they are — that is what
              makes the reset work rather than costing you the block.
            </p>
          )}

          <div className="mt-1">
            {today.slots.map((slot) => (
              <div
                key={slot.id}
                className={`border-line border-b py-2.5 last:border-b-0 ${
                  slot.supersetGroup ? 'border-l-ok border-l-2 pl-2.5' : ''
                }`}
              >
                <div className="flex items-baseline justify-between gap-2.5">
                  <Link
                    href={`/library/${slot.exercise.slug}`}
                    className="flex-1 text-[13.5px] font-semibold"
                  >
                    {slot.exercise.name}
                  </Link>
                  <span className="text-dim font-mono text-[11px] whitespace-nowrap">
                    {slot.effectiveSets} × {slot.repRangeLow}-{slot.repRangeHigh}
                    {slot.effectiveSets !== slot.plannedSets && (
                      <span className="text-faint ml-1">(was {slot.plannedSets})</span>
                    )}
                  </span>
                </div>
                <div className="text-faint mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                  <Tag highlight={slot.role === 'ANCHOR'}>{ROLE_LABEL[slot.role]}</Tag>
                  <Tag>{humanise(slot.exercise.primaryMuscle)}</Tag>
                  {slot.supersetGroup && <Tag tone="ok">paired</Tag>}
                  <span>{slot.restSeconds}s</span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardLabel>Why this order</CardLabel>
          <p className="text-dim mt-1.5 text-[12.5px] leading-[1.55]">
            Compounds first, while you are fresh. Whatever sits at the front of a session gets the
            most strength progress, and doing isolation first just drops the load on the compound
            that follows it.
            {paired
              ? ` ${paired.exercise.name} is paired with the next lift because they do not compete for the same muscle: same volume, shorter session.`
              : ''}
          </p>
        </Card>

        <StartSessionButton
          programDayId={day.id}
          weekIndex={next.weekIndex}
          openSessionId={openSession?.id}
          userId={user.id}
        />
      </div>
    </>
  )
}

function Tag({
  children,
  highlight,
  tone,
}: {
  children: React.ReactNode
  highlight?: boolean
  tone?: 'ok'
}) {
  const colour = highlight
    ? 'border-signal text-signal'
    : tone === 'ok'
      ? 'border-ok text-ok'
      : 'border-line text-dim'
  return (
    <span
      className={`rounded border px-1.5 py-px text-[8.5px] tracking-[0.08em] uppercase ${colour}`}
    >
      {children}
    </span>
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
      <AppHeader eyebrow="No block yet" title={`Hello, ${displayName}`} action={account} />
      <TodayOffline userId={userId} />
      <Card className="mt-4">
        <CardLabel>Nothing scheduled</CardLabel>
        <p className="text-dim mt-1.5 mb-3.5 text-[12.5px] leading-[1.55]">
          Tell Ledger how many days you can train, how long you have and what equipment you actually
          have. It builds the block from there, and shows you the trade-offs before you commit to
          it.
        </p>
        <Link
          href="/program"
          className="bg-signal text-signal-ink inline-flex w-full items-center justify-center rounded-lg px-4 py-3.5 text-[13px] font-extrabold tracking-[0.09em] uppercase"
        >
          Build my program
        </Link>
      </Card>
    </>
  )
}

function BlockFinished({
  userId,
  rootProgramId,
  account,
}: {
  userId: string
  rootProgramId: string
  account: React.ReactNode
}) {
  return (
    <>
      <AppHeader eyebrow="Block complete" title="Nicely done" action={account} />
      <TodayOffline userId={userId} />
      <Card className="mt-4">
        <CardLabel>Six weeks in the bank</CardLabel>
        <p className="text-dim mt-1.5 mb-3.5 text-[12.5px] leading-[1.55]">
          Every session in this block is logged. The next one keeps your anchors and rotates the
          accessories, which is what keeps progression readable.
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
