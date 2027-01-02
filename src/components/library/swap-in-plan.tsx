'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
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
import { swapInPlanAction } from '@/lib/program/lift-actions'

/** Another lift for the rest of the plan. Picking one opens it, which is also the way back. */
export function SwapInPlan({
  from,
  options,
}: {
  from: { id: string; name: string }
  options: readonly { id: string; slug: string; name: string; equipment: string }[]
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pick = async ({ id, slug }: { id: string; slug: string }) => {
    setBusy(true)
    setError(null)
    const answer = await swapInPlanAction(from.id, id).catch(() => ({
      error: 'Your plan is not changed. Check your signal and try again.',
    }))
    setBusy(false)
    setError(answer.error)
    if (answer.error) return
    setOpen(false)
    router.push(`/library/${slug}`)
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className={button({ variant: 'ghost' })}>Swap it in my plan</SheetTrigger>
      <SheetContent
        side="bottom"
        className="bg-ink border-line max-h-[88%] overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="text-lg font-extrabold">Swap {from.name}</SheetTitle>
          <SheetDescription className="text-dim text-xs leading-[1.55]">
            For the rest of your plan. Same muscle, same movement, same sets. What you have logged
            stays, and you can swap back.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-8">
          <p className="text-warn mb-2 text-[12px] empty:hidden" role="alert">
            {error}
          </p>
          <ul>
            {options.map((lift) => (
              <li key={lift.id} className="mb-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void pick(lift)}
                  className="bg-raise border-line w-full rounded-lg border px-3 py-2.5 text-left"
                >
                  <span className="block text-[13.5px] font-semibold">{lift.name}</span>
                  <span className="text-dim mt-0.5 block text-[11px]">
                    {humanise(lift.equipment)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {options.length === 0 && (
            <p className="text-dim text-[12.5px] leading-[1.55]">
              Nothing else in the library trains this muscle the same way with your equipment.
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
