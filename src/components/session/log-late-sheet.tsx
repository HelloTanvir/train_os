'use client'

import { useState, useSyncExternalStore } from 'react'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { daysToLog } from '@/lib/session/late'

const never = () => () => {}

const DAY_MS = 24 * 60 * 60 * 1000

/** For a workout that was done but not logged. Nothing is shown when it cannot have been. */
export function LogLateSheet({
  dayName,
  lastSessionAt,
  planBuiltAt,
  disabled,
  onPick,
}: {
  dayName: string
  lastSessionAt: string | undefined
  planBuiltAt: string
  disabled: boolean
  onPick: (startedAt: Date) => void
}) {
  const [open, setOpen] = useState(false)
  // The phone knows its own date, and Today can be a copy saved on another day.
  const today = useSyncExternalStore(
    never,
    () => new Date().toDateString(),
    () => null,
  )
  if (today === null) return null

  const days = daysToLog(new Date(today), {
    lastWorkout: lastSessionAt ? new Date(lastSessionAt) : undefined,
    planBuilt: new Date(planBuiltAt),
  })
  if (days.length === 0) return null

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        disabled={disabled}
        className="text-dim min-h-11 w-full text-center text-[12.5px] underline underline-offset-2"
      >
        Did this on another day? Log it
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="bg-ink border-line max-h-[88%] overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="text-lg font-extrabold">When did you do {dayName}?</SheetTitle>
          <SheetDescription className="text-dim text-xs leading-[1.55]">
            The same workout opens, without the rest timer, and is saved on that day.
          </SheetDescription>
        </SheetHeader>
        <ul className="px-4 pb-8">
          {days.map((day) => (
            <li key={day.toISOString()} className="mb-1.5">
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onPick(day)
                }}
                className="bg-raise border-line min-h-12 w-full rounded-lg border px-3 text-left text-[13.5px] font-semibold"
              >
                {describeDay(day, today)}
              </button>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  )
}

function describeDay(day: Date, today: string): string {
  const isYesterday = Date.parse(today) - day.getTime() < DAY_MS
  const date = day.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })
  return isYesterday ? `Yesterday, ${date}` : date
}
