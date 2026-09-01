'use client'

import { useEffect, useState } from 'react'
import { formatDuration } from '@/lib/format'

export interface RestState {
  seconds: number
  label: string
}

/**
 * The rest countdown, pinned above the navigation.
 *
 * Counts down from a timestamp taken once, rather than by decrementing on every tick: a
 * phone screen locked in a gym stops firing intervals, and a decrementing timer would come
 * back showing a rest that had barely moved.
 *
 * The parent remounts this with a key for each new rest, so the countdown resets without an
 * effect reaching in to reset it, and the current time is only ever read inside an effect
 * rather than during render.
 */
export function RestTimer({ rest, onDismiss }: { rest: RestState | null; onDismiss: () => void }) {
  const [remaining, setRemaining] = useState(rest?.seconds ?? 0)
  const [added, setAdded] = useState(0)

  useEffect(() => {
    if (!rest) return

    const startedAt = Date.now()
    const timer = setInterval(() => {
      setRemaining(rest.seconds + added - Math.floor((Date.now() - startedAt) / 1000))
    }, 250)

    return () => clearInterval(timer)
  }, [rest, added])

  const isUp = remaining <= 0

  return (
    <div
      className={`bg-raise border-signal fixed inset-x-0 bottom-[52px] z-20 mx-auto flex max-w-[460px] items-center gap-3 border-t px-4 py-3 transition-transform duration-300 ${
        rest ? 'translate-y-0' : 'translate-y-[200%]'
      }`}
      aria-hidden={rest ? undefined : true}
    >
      <output
        className={`min-w-[62px] font-mono text-[23px] font-bold ${isUp ? 'text-ok' : 'text-signal'}`}
      >
        {formatDuration(Math.max(remaining, 0))}
      </output>
      <p className="text-dim flex-1 text-[10.5px] leading-[1.4]">
        {isUp ? 'Rest is up — go when you are ready.' : rest?.label}
      </p>
      <button
        type="button"
        onClick={() => setAdded((current) => current + 30)}
        className="border-line text-bone rounded-md border px-2.5 py-1.5 text-[10.5px] font-semibold"
      >
        +30s
      </button>
      <button
        type="button"
        onClick={onDismiss}
        className="border-line text-bone rounded-md border px-2.5 py-1.5 text-[10.5px] font-semibold"
      >
        Skip
      </button>
    </div>
  )
}
