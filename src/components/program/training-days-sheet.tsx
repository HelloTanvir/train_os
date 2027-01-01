'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ledger/button'
import { WeekdayField } from '@/components/program/choice-controls'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { setTrainingDaysAction } from '@/lib/program/actions'

/** Moves the training days of a running plan, which changes nothing else about it. */
export function TrainingDaysSheet({ count, current }: { count: number; current: number[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [days, setDays] = useState(current)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const changeOpen = (isOpen: boolean) => {
    setDays(current)
    setError(null)
    setOpen(isOpen)
  }

  const save = () =>
    startTransition(async () => {
      const result = await setTrainingDaysAction(days)
      if (result.error) {
        setError(result.error)
        return
      }
      setOpen(false)
      router.refresh()
    })

  return (
    <Sheet open={open} onOpenChange={changeOpen}>
      <SheetTrigger className="text-signal min-h-11 text-[12.5px] font-semibold">
        {current.length > 0 ? 'Change your days' : 'Pick your days'}
      </SheetTrigger>

      <SheetContent
        side="bottom"
        className="bg-ink border-line max-h-[88%] overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="text-lg font-extrabold">Your training days</SheetTitle>
          <SheetDescription className="text-dim text-xs leading-[1.55]">
            Your lifts and your progress stay as they are. To train more or fewer days a week, build
            a new plan.
          </SheetDescription>
        </SheetHeader>

        <div className="px-4 pb-8">
          <WeekdayField
            legend={`${count} days a week`}
            count={count}
            selected={days}
            onChange={setDays}
          />
          <p className="text-warn mb-2 text-[11.5px] empty:hidden" role="status" aria-live="polite">
            {error}
          </p>
          <Button onClick={save} disabled={pending || (days.length > 0 && days.length < count)}>
            {pending ? 'Saving' : 'Save'}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
