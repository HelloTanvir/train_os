'use client'

import { useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button, button } from '@/components/ledger/button'
import { useRealtimeRows } from '@/lib/session/use-realtime'
import { useStart } from '@/lib/session/use-start'
import { useWaiting } from '@/lib/session/use-waiting'
import { sessionPath } from '@/lib/session/waiting'

/**
 * Also the Today screen's ear on the rest of the account.
 *
 * §11 names program changes as one of the two places cross-device state matters: a block
 * rebuilt on a laptop should not leave the phone showing yesterday's plan until someone
 * pulls to refresh.
 */
export function StartSessionButton({
  programDayId,
  weekIndex,
  openSessionId,
  userId,
}: {
  programDayId: string
  weekIndex: number
  openSessionId?: string | undefined
  userId: string
}) {
  const router = useRouter()
  const { start, pending, error } = useStart(userId)

  const refresh = useCallback(() => router.refresh(), [router])
  useRealtimeRows({ table: 'Program', filter: `userId=eq.${userId}`, onChange: refresh })

  const waiting = useWaiting(userId)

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
        Back to your session
      </Link>
    )
  }

  return (
    <>
      <Button disabled={pending || !waiting} onClick={() => start(programDayId, weekIndex)}>
        {pending ? 'Opening' : 'Start session'}
      </Button>
      <p className="text-warn mt-2 text-[11.5px] empty:hidden" role="status">
        {error}
      </p>
    </>
  )
}
