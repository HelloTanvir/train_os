'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ledger/button'
import { restartWeekAction, skipDayAction } from '@/lib/session/actions'
import { useStart } from '@/lib/session/use-start'
import { useWaiting } from '@/lib/session/use-waiting'
import type { MissedSessionAdvice } from '@/lib/program/missed'

/**
 * §7.11 on the Today screen.
 *
 * The tone is the feature. One missed session costs nothing measurable, so the banner says
 * so plainly instead of scolding — and none of the options is "double up to catch up",
 * because that buys a worse week than the one that was missed.
 *
 * Every button does what it says. "Start next week clean" drops the days still outstanding in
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
  const [changing, startTransition] = useTransition()
  const starting = useStart(userId)
  const waiting = useWaiting(userId)
  const pending = changing || starting.pending

  // With a workout waiting on this phone, the advice was given before it.
  if (advice.kind === 'NONE' || (waiting?.length && !starting.pending)) return null

  const shift = () => router.refresh()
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
    <div className="border-warn mb-3 rounded-[10px] border bg-[color-mix(in_srgb,var(--warn)_7%,transparent)] p-3.5">
      <h2 className="mb-1.5 text-[13px] font-bold">{advice.title}</h2>
      <p className="text-dim my-2 text-[11px] leading-[1.5]">{advice.explanation}</p>

      <div className="grid grid-cols-3 gap-1.5">
        {advice.choices.includes('SHIFT') && (
          <Button size="sm" onClick={shift} disabled={pending}>
            Shift week
          </Button>
        )}
        {advice.choices.includes('DROP') && (
          <Button size="sm" variant="ghost" onClick={drop} disabled={pending}>
            Drop it
          </Button>
        )}
        {advice.choices.includes('DO_TODAY') && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => starting.start(programDayId, weekIndex)}
            disabled={pending}
          >
            Do it today
          </Button>
        )}
        {advice.choices.includes('RESTART') && (
          <Button size="sm" onClick={restart} disabled={pending} className="col-span-3">
            Start next week clean
          </Button>
        )}
        {advice.choices.includes('REBUILD') && (
          <Button
            size="sm"
            onClick={() => router.push('/program/rebuild')}
            disabled={pending}
            className="col-span-3"
          >
            Rebuild the block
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

      <p className="text-warn mt-2 min-h-[14px] text-[11px]" role="status" aria-live="polite">
        {error ?? starting.error}
      </p>
    </div>
  )
}
