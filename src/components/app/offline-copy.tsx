'use client'

import { useEffect, useState } from 'react'
import { Card, CardLabel } from '@/components/ledger/card'
import { forgetPages } from '@/lib/offline/copies'
import { useIsOfflineCopy, useOfflineCopy } from '@/lib/offline/use-offline-copy'
import { useWaiting } from '@/lib/session/use-waiting'
import { nextSessionId, sessionPath, type WaitingWorkout } from '@/lib/session/waiting'

interface PlannedSession {
  programDayId: string
  weekIndex: number
}

/**
 * The session page to keep: the one started here, else the one open, else the one that comes next.
 * Undefined until the phone has been read, because saving Today without it would drop it.
 */
function useSessionToKeep(
  waiting: WaitingWorkout[] | null,
  { openSessionId, next, userId }: Parameters<typeof TodayOffline>[0],
): string | null | undefined {
  const [nextPath, setNextPath] = useState<string>()
  const { programDayId, weekIndex } = next ?? {}

  useEffect(() => {
    if (!programDayId || !weekIndex) return
    let cancelled = false
    void nextSessionId(userId, programDayId, weekIndex).then((sessionId) => {
      if (!cancelled) setNextPath(sessionPath(sessionId, { programDayId, weekIndex }))
    })
    return () => {
      cancelled = true
    }
  }, [programDayId, userId, weekIndex])

  if (!waiting) return undefined
  const started = waiting.find((workout) => workout.start && !workout.finish)
  if (started) return sessionPath(started.sessionId, started.start)
  if (openSessionId) return sessionPath(openSessionId)
  return next ? nextPath : null
}

/** Keeps Today for when there is no signal, and says when what is shown is out of date. */
export function TodayOffline({
  openSessionId,
  next,
  userId,
}: {
  openSessionId?: string | undefined
  /** The day on offer, kept ready to start with no signal. */
  next?: PlannedSession
  userId: string
}) {
  const waiting = useWaiting(userId)
  useOfflineCopy(useSessionToKeep(waiting, { openSessionId, next, userId }))
  const isCopy = useIsOfflineCopy()

  if (waiting?.some((workout) => workout.finish)) {
    return (
      <Card className="mt-4" role="status">
        <CardLabel>Workout finished</CardLabel>
        <p className="text-dim mt-1.5 text-[12.5px] leading-[1.55]">
          Saved on this phone. Open Ledger with signal to send it. Your next workout is worked out
          from it, so what is below is out of date until then.
        </p>
      </Card>
    )
  }

  return (
    <p className="text-warn text-[11px] leading-[1.5] not-empty:mt-3" role="status">
      {isCopy && 'No signal. This is the copy saved on your phone; it updates when signal returns.'}
    </p>
  )
}

/** Signing out, an expired login and a blocked account all end at the sign-in page. */
export function ForgetOfflineCopies() {
  useEffect(() => void forgetPages(), [])
  return null
}
