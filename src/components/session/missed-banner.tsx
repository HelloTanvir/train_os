'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ledger/button'
import { skipDayAction, startSessionAction } from '@/lib/session/actions'
import type { MissedSessionAdvice } from '@/lib/program/missed'

/**
 * §7.11 on the Today screen.
 *
 * The tone is the feature. One missed session costs nothing measurable, so the banner says
 * so plainly instead of scolding — and none of the options is "double up to catch up",
 * because that buys a worse week than the one that was missed.
 */
export function MissedBanner({
  advice,
  programDayId,
  weekIndex,
}: {
  advice: MissedSessionAdvice
  programDayId: string
  weekIndex: number
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  if (advice.kind === 'NONE') return null

  const shift = () => router.refresh()
  const drop = () =>
    startTransition(async () => {
      await skipDayAction(programDayId, weekIndex)
      router.refresh()
    })
  const doToday = () => startTransition(() => startSessionAction(programDayId, weekIndex))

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
          <Button size="sm" variant="ghost" onClick={doToday} disabled={pending}>
            Do it today
          </Button>
        )}
        {advice.choices.includes('RESTART') && (
          <Button size="sm" onClick={shift} disabled={pending} className="col-span-3">
            Restart the week
          </Button>
        )}
        {advice.choices.includes('REBUILD') && (
          <Button
            size="sm"
            onClick={() => router.push('/program/rebuild')}
            disabled={pending}
            className="col-span-3"
          >
            Rebuild, starting {advice.loadReductionPercent}% lighter
          </Button>
        )}
      </div>
    </div>
  )
}
