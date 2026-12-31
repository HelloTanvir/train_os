'use client'

import { useState } from 'react'
import { button } from '@/components/ledger/button'
import { TextInput } from '@/components/ledger/field'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { humanise } from '@/lib/format'
import type { LiftOption } from '@/lib/session/extra-lifts'

const SHOWN = 30

/** A lift on top of the plan, for today. The list comes with the page, so it works with no signal. */
export function AddLiftSheet({
  options,
  onAdd,
}: {
  options: readonly LiftOption[]
  onAdd: (option: LiftOption) => void
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const found = options.filter(({ name, muscle }) => {
    const text = `${name} ${muscle}`.toLowerCase().replaceAll('_', ' ')
    return words.every((word) => text.includes(word))
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setSearch('')
      }}
    >
      <SheetTrigger className={button({ variant: 'ghost', className: 'mb-2.5' })}>
        Add a lift
      </SheetTrigger>

      <SheetContent
        side="bottom"
        className="bg-ink border-line h-[88%] overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="text-lg font-extrabold">Add a lift</SheetTitle>
          <SheetDescription className="text-dim text-xs leading-[1.55]">
            For today only. Your plan stays as it is.
          </SheetDescription>
        </SheetHeader>

        <div className="px-4 pb-8">
          <TextInput
            type="search"
            aria-label="Search lifts"
            placeholder="Name or muscle"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <ul className="mt-2">
            {found.slice(0, SHOWN).map((option) => (
              <li key={option.id} className="border-line border-b last:border-b-0">
                <button
                  type="button"
                  onClick={() => {
                    onAdd(option)
                    setOpen(false)
                    setSearch('')
                  }}
                  className="min-h-12 w-full py-2.5 text-left"
                >
                  <span className="block text-[14px] font-semibold">{option.name}</span>
                  <span className="text-dim block text-[11.5px]">
                    {humanise(option.muscle)} · {humanise(option.equipment)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="text-dim mt-3 text-[12px] empty:hidden" role="status">
            {found.length === 0
              ? 'No lift matches that.'
              : found.length > SHOWN && `${found.length - SHOWN} more. Type to narrow it down.`}
          </p>
        </div>
      </SheetContent>
    </Sheet>
  )
}
