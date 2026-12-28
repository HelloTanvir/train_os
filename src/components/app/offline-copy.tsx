'use client'

import { useEffect } from 'react'
import { Card, CardLabel } from '@/components/ledger/card'
import { forgetPages } from '@/lib/offline/copies'
import { useIsOfflineCopy, useOfflineCopy } from '@/lib/offline/use-offline-copy'
import { useWaiting } from '@/lib/session/use-waiting'

/** Keeps Today for when there is no signal, and says when what is shown is out of date. */
export function TodayOffline({
  openSessionId,
  userId,
}: {
  openSessionId?: string | undefined
  userId: string
}) {
  useOfflineCopy(openSessionId)
  const isCopy = useIsOfflineCopy()
  const waiting = useWaiting(userId)

  if (waiting.length > 0) {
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
