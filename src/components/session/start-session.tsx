'use client'

import { useTransition } from 'react'
import { Button } from '@/components/ledger/button'
import { startSessionAction } from '@/lib/session/actions'

export function StartSessionButton({
  programDayId,
  weekIndex,
  isResuming,
}: {
  programDayId: string
  weekIndex: number
  isResuming: boolean
}) {
  const [pending, startTransition] = useTransition()

  return (
    <Button
      disabled={pending}
      onClick={() => startTransition(() => startSessionAction(programDayId, weekIndex))}
    >
      {pending ? 'Opening' : isResuming ? 'Back to your session' : 'Start session'}
    </Button>
  )
}
