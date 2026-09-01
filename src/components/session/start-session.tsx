'use client'

import { useCallback, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ledger/button'
import { startSessionAction } from '@/lib/session/actions'
import { useRealtimeRows } from '@/lib/session/use-realtime'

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
  isResuming,
  userId,
}: {
  programDayId: string
  weekIndex: number
  isResuming: boolean
  userId: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  const refresh = useCallback(() => router.refresh(), [router])
  useRealtimeRows({ table: 'Program', filter: `userId=eq.${userId}`, onChange: refresh })

  return (
    <Button
      disabled={pending}
      onClick={() => startTransition(() => startSessionAction(programDayId, weekIndex))}
    >
      {pending ? 'Opening' : isResuming ? 'Back to your session' : 'Start session'}
    </Button>
  )
}
