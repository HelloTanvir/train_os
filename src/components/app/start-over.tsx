'use client'

import { useRouter } from 'next/navigation'
import { ConfirmButton } from '@/components/ledger/confirm-button'
import { downloadHistory } from '@/lib/history/download'
import { startOver } from '@/lib/session/cancel'

/** Back to an empty Ledger, for someone who has been trying it out or wants a clean start. */
export function StartOver({ userId, workouts }: { userId: string; workouts: number }) {
  const router = useRouter()

  const reset = async () => {
    await startOver(userId)
    router.push('/today')
    router.refresh()
  }

  return (
    <>
      <p className="text-dim mt-2 mb-3 text-[12px] leading-[1.5]">
        Clears your plans and workouts, so you can begin again with a new plan.
      </p>
      <ConfirmButton
        label="Start over"
        confirmLabel="Delete it all"
        keepLabel="Keep everything"
        onConfirm={reset}
      >
        <p>
          This deletes your plans
          {workouts > 0 && `, ${workouts === 1 ? 'your workout' : `all ${workouts} workouts`}`} and
          the lifts you said hurt. It cannot be undone.
        </p>
        <p className="mt-1.5">
          Your account, settings, notes, body weight, lifts you never want, and workouts imported
          from Hevy stay.
          {workouts > 0 && (
            <>
              {' '}
              <button type="button" onClick={downloadHistory} className="text-signal underline">
                Export everything first
              </button>
            </>
          )}
        </p>
      </ConfirmButton>
    </>
  )
}
