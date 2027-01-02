'use client'

import { useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button, button } from '@/components/ledger/button'
import { Card } from '@/components/ledger/card'
import { LogLateSheet } from '@/components/session/log-late-sheet'
import { weekdayName } from '@/lib/program/training-days'
import { useNextTrainingDay } from '@/lib/program/use-training-days'
import { useRealtimeRows } from '@/lib/session/use-realtime'
import { useStart } from '@/lib/session/use-start'
import { useWaiting } from '@/lib/session/use-waiting'
import { sessionPath } from '@/lib/session/waiting'
import { useIsToday } from '@/lib/use-is-today'

/**
 * Also the Today screen's ear on the rest of the account.
 *
 * Program changes are one of the two places cross-device state matters: a block
 * rebuilt on a laptop should not leave the phone showing yesterday's plan until someone
 * pulls to refresh.
 */
export function StartSessionButton({
  programDayId,
  dayName,
  weekIndex,
  lastSessionAt,
  planBuiltAt,
  trainingDays,
  openSessionId,
  userId,
  result,
}: {
  programDayId: string
  dayName: string
  weekIndex: number
  /** When the last finished workout started. */
  lastSessionAt?: string | undefined
  planBuiltAt: string
  /** Weekdays, Sunday as 0. Empty when any day is a training day. */
  trainingDays: readonly number[]
  openSessionId?: string | undefined
  userId: string
  /** What the last workout came to. */
  result: React.ReactNode
}) {
  const router = useRouter()
  const { start, pending, error } = useStart(userId)

  const refresh = useCallback(() => router.refresh(), [router])
  useRealtimeRows({ table: 'Program', filter: `userId=eq.${userId}`, onChange: refresh })

  const waiting = useWaiting(userId)
  const trainedToday = useIsToday(lastSessionAt)
  const nextTrainingDay = useNextTrainingDay(trainingDays)
  const nextDayName = nextTrainingDay && weekdayName(nextTrainingDay.day)
  const isDueToday = !trainedToday && !nextTrainingDay?.isDayOff

  // The day above is the one just finished, and TodayOffline says so at the top of the screen.
  if (waiting?.some((workout) => workout.finish)) return null

  const started = waiting?.find((workout) => workout.start)
  const openPath = started
    ? sessionPath(started.sessionId, started.start)
    : openSessionId && sessionPath(openSessionId)

  // A link rather than the action, so the way back to a workout does not depend on signal. Not
  // while starting: the start waits on the phone too, and the button would change under the thumb.
  if (openPath && !pending) {
    return (
      <Link href={openPath} className={button()}>
        Back to your workout
      </Link>
    )
  }

  return (
    <>
      <DoneToday lastSessionAt={lastSessionAt}>
        <p className="text-dim mt-1 text-[12.5px] leading-[1.5]">
          Your workout is saved. {dayName} is next, and it can wait for{' '}
          {nextDayName ?? 'another day'}.
        </p>
        {result}
      </DoneToday>
      {!trainedToday && nextTrainingDay?.isDayOff && (
        <Card role="status">
          <h2 className="text-[15px] font-bold">Rest day</h2>
          <p className="text-dim mt-1 text-[12.5px] leading-[1.5]">
            {dayName} is next, on {nextDayName}. You can also do it today.
          </p>
        </Card>
      )}
      <Button
        variant={isDueToday ? 'primary' : 'ghost'}
        disabled={pending || !waiting}
        onClick={() => start(programDayId, weekIndex)}
      >
        {pending ? 'Opening' : isDueToday ? 'Start workout' : `Start ${dayName} now`}
      </Button>
      <p className="text-warn mt-2 text-[11.5px] empty:hidden" role="status">
        {error}
      </p>
      <LogLateSheet
        dayName={dayName}
        lastSessionAt={lastSessionAt}
        planBuiltAt={planBuiltAt}
        disabled={pending || !waiting}
        onPick={(startedAt) => start(programDayId, weekIndex, startedAt)}
      />
    </>
  )
}

/** Shown for the rest of the day a workout was finished on. */
export function DoneToday({
  lastSessionAt,
  children,
}: {
  lastSessionAt: string | undefined
  children: React.ReactNode
}) {
  if (!useIsToday(lastSessionAt)) return null
  return (
    <Card role="status">
      <h2 className="text-ok text-[15px] font-bold">✓ Done for today</h2>
      {children}
    </Card>
  )
}
