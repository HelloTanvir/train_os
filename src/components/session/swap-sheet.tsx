'use client'

import { useState } from 'react'
import { button } from '@/components/ledger/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { humanise } from '@/lib/format'
import type { LiftView } from '@/lib/session/session-slots'
import { cn } from '@/lib/utils'
import type { Unit } from '@/lib/validation/domain'

/**
 * Another lift for a slot, today only.
 *
 * One tap picks and closes. There is nothing to confirm, because the planned lift is at the top of
 * the same list and nothing already ticked changes.
 */
export function SwapSheet({
  current,
  options,
  plannedId,
  unit,
  onPick,
}: {
  current: LiftView
  /** The planned lift first, then the ones that can stand in for it. */
  options: readonly LiftView[]
  plannedId: string
  unit: Unit
  onPick: (exerciseId: string) => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label={`Swap for today: ${current.name}`}
        className={cn(button({ variant: 'quiet', size: 'chip' }), 'min-h-11 text-[12.5px]')}
      >
        Swap for today
      </SheetTrigger>

      <SheetContent
        side="bottom"
        className="bg-ink border-line max-h-[88%] overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="text-lg font-extrabold">Swap for today</SheetTitle>
          <SheetDescription className="text-dim text-xs leading-[1.55]">
            Same muscle, same movement. Your plan stays as it is, and sets you have done stay
            logged.
          </SheetDescription>
        </SheetHeader>

        <div className="px-4 pb-8">
          <ul>
            {options.map((lift) => {
              const chosen = lift.exerciseId === current.exerciseId
              return (
                <li key={lift.exerciseId} className="mb-1.5">
                  <button
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => {
                      if (!chosen) onPick(lift.exerciseId)
                      setOpen(false)
                    }}
                    className={`bg-raise w-full rounded-lg border px-3 py-2.5 text-left ${chosen ? 'border-signal' : 'border-line'}`}
                  >
                    <span className="block text-[13.5px] font-semibold">{lift.name}</span>
                    <span className="text-dim mt-0.5 block text-[11px]">
                      {[
                        lift.exerciseId === plannedId ? 'In your plan' : null,
                        humanise(lift.equipment),
                        lastTime(lift, unit),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          {options.length === 1 && (
            <p className="text-dim mt-3 text-[12.5px] leading-[1.55]">
              Nothing else in the library trains this muscle the same way with your equipment.
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function lastTime({ previous, suggestedWeight }: LiftView, unit: Unit): string {
  const [first] = previous
  if (!first) {
    return suggestedWeight === undefined
      ? 'No history yet'
      : `Imported history points to ${suggestedWeight} ${unit.toLowerCase()}`
  }
  const load = first.weight > 0 ? `${first.weight} ${unit.toLowerCase()} × ` : ''
  return `Last time ${load}${first.reps}${load ? '' : ' reps'}`
}
