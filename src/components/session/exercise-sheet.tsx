'use client'

import { useState } from 'react'
import { button } from '@/components/ledger/button'
import { Demonstration } from '@/components/library/demonstration'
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

/**
 * The exercise guide, over the session rather than instead of it.
 *
 * It used to be a link to /library/[slug]. Tapping it mid-rest navigated away, which unmounted
 * the rest timer and lost the countdown — so checking a cue during the ninety seconds a cue is
 * most useful cost the user their rest. The content is loaded with the session, so opening
 * this fetches nothing.
 */
export function ExerciseSheet({ guide }: { guide: LiftView['guide'] }) {
  const [open, setOpen] = useState(false)
  const { demonstration } = guide
  const { steps, cues, commonMistakes } = guide.content

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label={`How to do ${guide.name}`}
        className={cn(button({ variant: 'quiet', size: 'chip' }), 'min-h-11 text-[12.5px]')}
      >
        How to do it
      </SheetTrigger>

      <SheetContent
        side="bottom"
        className="bg-ink border-line max-h-[88%] overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="text-lg font-extrabold">{guide.name}</SheetTitle>
          <SheetDescription className="text-dim text-xs">{guide.summary}</SheetDescription>
        </SheetHeader>

        <div className="px-4 pb-8">
          {demonstration && (
            <Demonstration media={demonstration} alt={`${guide.name} demonstration`} />
          )}

          {steps.length > 0 && (
            <>
              <h3 className="text-dim mt-3 mb-2 text-[9.5px] font-semibold tracking-[0.14em] uppercase">
                How to perform
              </h3>
              <ol className="[counter-reset:step]">
                {steps.map((step) => (
                  <li
                    key={step}
                    className="relative list-none pb-2.5 pl-6 text-[12.5px] leading-[1.5] [counter-increment:step] before:absolute before:top-px before:left-0 before:flex before:size-[17px] before:items-center before:justify-center before:rounded before:border before:border-current/25 before:font-mono before:text-[9.5px] before:text-(--signal) before:content-[counter(step)]"
                  >
                    {step}
                  </li>
                ))}
              </ol>
            </>
          )}

          {cues.length > 0 && (
            <>
              <h3 className="text-dim mt-4 mb-2 text-[9.5px] font-semibold tracking-[0.14em] uppercase">
                Cues that matter
              </h3>
              <ul>
                {cues.map((cue) => (
                  <li
                    key={cue.label}
                    className="border-line flex gap-2.5 border-b py-2 text-[12.5px] leading-[1.5] last:border-b-0"
                  >
                    <span className="text-signal pt-0.5 font-mono text-[11px]">→</span>
                    <span>
                      <b>{cue.label}.</b> {cue.text}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {commonMistakes.length > 0 && (
            <>
              <h3 className="text-dim mt-4 mb-2 text-[9.5px] font-semibold tracking-[0.14em] uppercase">
                Common mistakes
              </h3>
              <ul>
                {commonMistakes.map((mistake) => (
                  <li
                    key={mistake.label}
                    className="border-line flex gap-2.5 border-b py-2 text-[12.5px] leading-[1.5] last:border-b-0"
                  >
                    <span className="text-warn pt-0.5 font-mono text-[11px]">✕</span>
                    <span>
                      <b>{mistake.label}.</b> {mistake.why}{' '}
                      <span className="text-dim">{mistake.fix}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {steps.length === 0 && cues.length === 0 && commonMistakes.length === 0 && (
            <p className="text-dim mt-3 text-[12.5px] leading-[1.55]">
              No written guide for this one yet.
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
