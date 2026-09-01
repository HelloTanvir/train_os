'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setExerciseFlagsAction } from '@/lib/admin/actions'

/**
 * The publish and programmable toggles, inline in the table.
 *
 * Optimistic in feel but not in truth: the label changes only once the server has agreed,
 * because "programmable" is refused for an exercise with no movement pattern and showing it
 * flipped before that check would be a lie the user then has to un-believe.
 */
export function ExerciseFlags({
  exerciseId,
  status,
  isProgrammable,
}: {
  exerciseId: string
  status: 'DRAFT' | 'PUBLISHED'
  isProgrammable: boolean
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const toggle = (flags: Parameters<typeof setExerciseFlagsAction>[1]) =>
    startTransition(async () => {
      const result = await setExerciseFlagsAction(exerciseId, flags)
      setError(result.error)
      if (!result.error) router.refresh()
    })

  return (
    <div className="flex flex-none items-center gap-1.5">
      {error && (
        <span className="text-warn max-w-[220px] text-[10px] leading-tight" role="status">
          {error}
        </span>
      )}

      <Toggle
        on={status === 'PUBLISHED'}
        pending={pending}
        onLabel="published"
        offLabel="draft"
        onClick={() => toggle({ status: status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED' })}
      />
      <Toggle
        on={isProgrammable}
        pending={pending}
        onLabel="programmable"
        offLabel="browse only"
        onClick={() => toggle({ isProgrammable: !isProgrammable })}
      />
    </div>
  )
}

function Toggle({
  on,
  pending,
  onLabel,
  offLabel,
  onClick,
}: {
  on: boolean
  pending: boolean
  onLabel: string
  offLabel: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={pending}
      onClick={onClick}
      className={`bg-raise flex-none rounded-md border px-2.5 py-1.5 text-[10.5px] disabled:opacity-50 ${
        on ? 'border-ok text-ok' : 'border-line text-dim'
      }`}
    >
      {on ? onLabel : offLabel}
    </button>
  )
}
