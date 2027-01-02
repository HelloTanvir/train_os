'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { swapInPlanAction } from '@/lib/program/lift-actions'

interface Lift {
  exerciseId: string
  name: string
}

/** Under a lift that stands in for today, with the way to keep it for the rest of the plan. */
export function SwappedToday({
  planned,
  current,
  isKept,
}: {
  planned: Lift
  current: Lift
  /** Already in the plan from now on. */
  isKept: boolean
}) {
  const router = useRouter()
  const [status, setStatus] = useState<'today' | 'saving' | 'kept'>(isKept ? 'kept' : 'today')
  const [error, setError] = useState<string | null>(null)

  const keep = async () => {
    setStatus('saving')
    setError(null)
    const answer = await swapInPlanAction(planned.exerciseId, current.exerciseId).catch(() => ({
      error: 'Your plan is not changed. Check your signal and try again.',
    }))
    setError(answer.error)
    setStatus(answer.error ? 'today' : 'kept')
    if (!answer.error) router.refresh()
  }

  return (
    <div className="text-dim mt-1 text-[11.5px] leading-[1.45]">
      <p role="status">
        {status === 'kept'
          ? `In your plan from now on, instead of ${planned.name}`
          : `Today only, instead of ${planned.name}`}
      </p>
      {status !== 'kept' && (
        <button
          type="button"
          disabled={status === 'saving'}
          onClick={() => void keep()}
          className="min-h-11 text-[12.5px] underline underline-offset-2"
        >
          {status === 'saving' ? 'Changing your plan' : 'Use it for the rest of my plan'}
        </button>
      )}
      <p className="text-warn text-[12px] empty:hidden" role="alert">
        {error}
      </p>
    </div>
  )
}
