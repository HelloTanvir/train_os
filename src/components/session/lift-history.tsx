'use client'

import { button } from '@/components/ledger/button'
import { LocalDate } from '@/components/ledger/local-date'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import type { LiftView } from '@/lib/session/session-slots'
import { cn } from '@/lib/utils'
import type { Unit } from '@/lib/validation/domain'

/**
 * What the user did with this lift before, over the workout rather than instead of it.
 *
 * It came with the page, so it opens with no signal and the rest timer keeps running.
 */
export function LiftHistory({ lift, unit }: { lift: LiftView; unit: Unit }) {
  const { name, history, personalBest } = lift

  return (
    <Sheet>
      <SheetTrigger
        aria-label={`History of ${name}`}
        className={cn(button({ variant: 'quiet', size: 'chip' }), 'min-h-11 text-[12.5px]')}
      >
        History
      </SheetTrigger>

      <SheetContent
        side="bottom"
        className="bg-ink border-line max-h-[88%] overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="text-lg font-extrabold">{name}</SheetTitle>
          <SheetDescription className="text-dim text-xs">
            {personalBest
              ? `Best set so far: ${formatSet(personalBest, unit)}`
              : 'Your last workouts with this lift'}
          </SheetDescription>
        </SheetHeader>

        <div className="px-4 pb-8">
          {history?.length ? (
            <ul>
              {history.map(({ startedAt, isDeload, sets }, index) => (
                <li key={index} className="border-line border-b py-2.5 last:border-b-0">
                  <p className="text-dim text-[11.5px]">
                    <LocalDate instant={startedAt} />
                    {isDeload && ' · easy week'}
                  </p>
                  <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[13px] tabular-nums">
                    {sets.map((set, at) => (
                      <li key={at}>
                        {set.isDropSet && <span className="text-dim font-sans">drop </span>}
                        {formatSet(set, unit)}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-dim text-[12.5px] leading-[1.55]">
              {history
                ? 'You have not finished a workout with this lift yet.'
                : 'Not loaded yet. It needs signal the first time.'}
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function formatSet({ weight, reps }: { weight: number; reps: number }, unit: Unit): string {
  return weight > 0 ? `${weight} ${unit.toLowerCase()} × ${reps}` : `${reps} reps`
}
