'use client'

import { useCallback, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button, button } from '@/components/ledger/button'
import { useIsOfflineCopy } from '@/lib/offline/use-offline-copy'
import { startSessionAction } from '@/lib/session/actions'
import { useRealtimeRows } from '@/lib/session/use-realtime'
import { useWaiting } from '@/lib/session/use-waiting'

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
  const [pending, startTransition] = useTransition()

  const refresh = useCallback(() => router.refresh(), [router])
  useRealtimeRows({ table: 'Program', filter: `userId=eq.${userId}`, onChange: refresh })

  const isCopy = useIsOfflineCopy()
  const waiting = useWaiting(userId)

  // The day above is the one just finished, and TodayOffline says so at the top of the screen.
  if (waiting.length > 0) return null

  // A link rather than the action, so the way back to a workout does not depend on signal.
  if (openSessionId) {
    return (
      <Link href={`/session/${openSessionId}`} className={button()}>
        Back to your session
      </Link>
    )
  }

  return (
    <Button
      disabled={pending || isCopy}
      onClick={() => startTransition(() => startSessionAction(programDayId, weekIndex))}
    >
      {pending ? 'Opening' : isCopy ? 'Starting needs signal' : 'Start session'}
    </Button>
  )
}
