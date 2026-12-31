'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ledger/button'
import { restartWeekAction, skipDayAction } from '@/lib/session/actions'
import { useWaiting } from '@/lib/session/use-waiting'
import type { MissedSessionAdvice } from '@/lib/program/missed'

/**
 * The missed-session policy, on the Today screen.
 *
 * The tone is the feature. One missed session costs nothing measurable, so the banner says
 * so plainly instead of scolding — and none of the options is "double up to catch up",
 * because that buys a worse week than the one that was missed.
 *
 * Every button does what it says. "Skip to next week" drops the days still outstanding in
 * this week rather than pretending to rewind it, and the rebuild says how much lighter to
 * start rather than implying the app will do it — Ledger prescribes from logged history, and
 * it has no history of a five-week layoff to prescribe from.
 */
export function MissedBanner({
  advice,
  programDayId,
  weekIndex,
  userId,
}: {
  advice: MissedSessionAdvice
  programDayId: string
  weekIndex: number
  userId: string
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const waiting = useWaiting(userId)

  // With a workout waiting on this phone, the advice was given before it.
  if (advice.kind === 'NONE' || waiting?.length) return null

  const drop = () =>
    startTransition(async () => {
      await skipDayAction(programDayId, weekIndex)
      router.refresh()
    })
  const restart = () =>
    startTransition(async () => {
      const result = await restartWeekAction()
      setError(result.error)
      if (!result.error) router.refresh()
    })

  return (
    <div
      className={`mb-3 rounded-[10px] border bg-[color-mix(in_srgb,var(--warn)_7%,transparent)] p-3.5 ${advice.kind === 'SINGLE' ? 'border-line' : 'border-warn'}`}
    >
      <h2 className="mb-1.5 text-[13px] font-bold">{advice.title}</h2>
      <p className="text-dim my-2 text-[11px] leading-[1.5]">{advice.explanation}</p>

      <div className="grid gap-1.5 empty:hidden">
        {advice.choices.includes('DROP') && (
          <Button size="sm" variant="ghost" onClick={drop} disabled={pending}>
            Skip this workout
          </Button>
        )}
        {advice.choices.includes('RESTART') && (
          <Button size="sm" onClick={restart} disabled={pending}>
            Skip to next week
          </Button>
        )}
        {advice.choices.includes('REBUILD') && (
          <Button size="sm" onClick={() => router.push('/program/rebuild')} disabled={pending}>
            Build a new plan
          </Button>
        )}
      </div>

      {advice.kind === 'REBUILD' && advice.loadReductionPercent !== undefined && (
        <p className="text-faint mt-2 text-[11px] leading-[1.5]">
          Start the first session of each lift around {advice.loadReductionPercent}% below where you
          left off. Ledger prefills from your history, so type over it the first time and it will
          follow from there.
        </p>
      )}

      <p className="text-warn mt-2 text-[11.5px] empty:hidden" role="status" aria-live="polite">
        {error}
      </p>
    </div>
  )
}
