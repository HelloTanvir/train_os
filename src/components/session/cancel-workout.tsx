'use client'

import { useRouter } from 'next/navigation'
import { ConfirmButton } from '@/components/ledger/confirm-button'
import { cancelWorkout } from '@/lib/session/cancel'

/** The way out of a workout opened by mistake. Finishing it would count it as done. */
export function CancelWorkout({ sessionId, setsDone }: { sessionId: string; setsDone: number }) {
  const router = useRouter()

  const cancel = async () => {
    const outcome = await cancelWorkout(sessionId)
    if (outcome.status === 'failed') return outcome.reason
    if (outcome.status === 'dropped here') {
      // A full load, because the router would wait behind a request that is still hanging.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = '/today'
      return
    }
    router.push('/today')
    router.refresh()
  }

  return (
    <ConfirmButton
      label="Cancel workout"
      confirmLabel="Cancel this workout"
      keepLabel="Keep going"
      onConfirm={cancel}
    >
      {setsDone > 0
        ? `This deletes the ${setsDone === 1 ? 'set' : `${setsDone} sets`} you logged here. `
        : 'Nothing is logged yet. '}
      The workout goes back to Today, and you can start it again.
    </ConfirmButton>
  )
}
