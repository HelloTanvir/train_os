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
import { joinNames } from '@/lib/format'
import { SHORT_DAY_MINUTES, shortenDay, type ShortenableSlot } from '@/lib/program/short-day'
import { cn } from '@/lib/utils'

/** A lift with its whole workout's sets, whether or not today has been shortened already. */
export type ShortDayLift = ShortenableSlot & { slotId: string; name: string }

/**
 * Fits what is left of the workout into the time there is, today only.
 *
 * One tap picks and closes, like a swap. Each choice says what it keeps, and a choice that would
 * cut nothing is not offered.
 */
export function ShortDaySheet({
  lifts,
  onPick,
}: {
  lifts: readonly ShortDayLift[]
  onPick: (setsBySlot: ReadonlyMap<string, number>) => void
}) {
  const [open, setOpen] = useState(false)

  const choices = SHORT_DAY_MINUTES.flatMap((minutes) => {
    const shortened = shortenDay(lifts, minutes)
    const after = lifts.map((lift, index) => ({ ...lift, sets: shortened[index] ?? lift.sets }))
    return after.some((lift, index) => lift.sets < (lifts[index]?.sets ?? 0))
      ? [{ minutes, after }]
      : []
  })
  if (choices.length === 0) return null

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className={cn(
          button({ variant: 'quiet', size: 'chip' }),
          'mb-3 min-h-11 w-auto text-[12.5px]',
        )}
      >
        Short on time?
      </SheetTrigger>

      <SheetContent
        side="bottom"
        className="bg-ink border-line max-h-[88%] overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="text-lg font-extrabold">How long do you have?</SheetTitle>
          <SheetDescription className="text-dim text-xs leading-[1.55]">
            Counted from now. Today only: same weights, fewer sets, and nothing to make up later.
          </SheetDescription>
        </SheetHeader>

        <ul className="px-4 pb-8">
          {choices.map(({ minutes, after }) => (
            <li key={minutes} className="mb-1.5">
              <button
                type="button"
                onClick={() => {
                  onPick(new Map(after.map((lift) => [lift.slotId, lift.sets])))
                  setOpen(false)
                }}
                className="bg-raise border-line w-full rounded-lg border px-3 py-2.5 text-left"
              >
                <span className="block text-[13.5px] font-semibold">{minutes} minutes</span>
                <span className="text-dim mt-0.5 block text-[11px] leading-[1.45]">
                  {describe(after)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  )
}

function describe(lifts: readonly ShortDayLift[]): string {
  const toDo = lifts.filter((lift) => lift.sets > lift.done)
  const sets = toDo.reduce((total, lift) => total + lift.sets - lift.done, 0)
  const leftOut = lifts.filter((lift) => lift.sets === 0).map((lift) => lift.name)
  const kept = `${toDo.length} ${toDo.length === 1 ? 'lift' : 'lifts'}, ${sets} ${sets === 1 ? 'set' : 'sets'} to do.`
  return leftOut.length > 0 ? `${kept} Leaves out ${joinNames(leftOut)}.` : kept
}
