'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ledger/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { startDeloadAction, swapAccessoriesAction } from '@/lib/program/actions'
import {
  blockTransitionOptions,
  EXERCISE_ROTATION_WARNING,
  type BlockTransitionKind,
} from '@/lib/program/transition'

/**
 * §7.10, as a sheet. Every path states what it costs rather than what it offers, and the
 * recommendation moves with how far through the block the user is.
 */
export function ChangeProgramSheet({
  currentWeek,
  totalWeeks,
}: {
  currentWeek: number
  totalWeeks: number
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const options = blockTransitionOptions({ currentWeek, totalWeeks })

  const choose = (kind: BlockTransitionKind) => {
    setError(null)

    if (kind === 'FINISH_BLOCK') {
      setOpen(false)
      return
    }

    if (kind === 'EMERGENCY_REBUILD') {
      router.push('/program/rebuild')
      return
    }

    startTransition(async () => {
      const result =
        kind === 'SWAP_ACCESSORIES' ? await swapAccessoriesAction() : await startDeloadAction()

      if (result.error) {
        setError(result.error)
        return
      }
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className="border-line text-dim flex-none rounded-md border px-2.5 py-2 text-[10.5px] font-semibold">
        Change
      </SheetTrigger>

      <SheetContent
        side="bottom"
        className="bg-ink border-line max-h-[88%] overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="text-lg font-extrabold">Change the program</SheetTitle>
          <SheetDescription className="text-dim text-xs leading-[1.55]">
            You are {currentWeek} of {totalWeeks} weeks into this block. How you change matters more
            than what you change to.
          </SheetDescription>
        </SheetHeader>

        <div className="px-4 pb-8">
          {options.map((option) => (
            <button
              key={option.kind}
              type="button"
              disabled={pending}
              onClick={() => choose(option.kind)}
              className={`bg-raise mb-2 block w-full rounded-[9px] border p-3.5 text-left disabled:opacity-50 ${
                option.isRecommended ? 'border-signal' : 'border-line'
              }`}
            >
              <span
                className={`block text-[13px] font-bold ${option.isRecommended ? 'text-signal' : ''}`}
              >
                {option.title}
                {option.isRecommended ? ' · recommended' : ''}
              </span>
              <span className="text-dim mt-1 block text-[11px] leading-[1.5]">
                {option.consequence}
              </span>
            </button>
          ))}

          <p className="text-warn my-1 min-h-[16px] text-[11.5px]" role="status" aria-live="polite">
            {error}
          </p>

          <p className="text-faint mt-1 text-[11px] leading-[1.5]">{EXERCISE_ROTATION_WARNING}</p>

          <Button variant="ghost" className="mt-4" onClick={() => setOpen(false)}>
            Keep it as it is
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
