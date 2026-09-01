'use client'

import { useEffect, useRef, useState } from 'react'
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
 * back showing a rest that had barely moved. The parent remounts this with a key for each
 * new rest, so the countdown resets without an effect reaching in to reset it, and the
 * current time is only ever read inside an effect rather than during render.
 *
 * The start is held in a ref, set once per rest. It used to be a local of the interval
 * effect, and tapping +30s re-runs that effect, so it took a fresh timestamp and restarted
 * the whole rest — a lifter at 0:10 asking for thirty more seconds got three and a half
 * minutes.
 *
 * Nothing here is announced continuously. `<output>` is an implicit live region, so the
 * digits used to be read aloud once a second for the length of an entire rest, cutting off
 * every other announcement the user was trying to hear. The digits are now hidden from
 * assistive technology and a single polite message marks the one moment that matters.
 */
export function RestTimer({ rest, onDismiss }: { rest: RestState | null; onDismiss: () => void }) {
  const [remaining, setRemaining] = useState(rest?.seconds ?? 0)
  const [added, setAdded] = useState(0)
  const startedAt = useRef<number | null>(null)

  useEffect(() => {
    if (!rest) return

    // Only ever set once for this rest. The effect re-runs when +30s is tapped, and taking a
    // fresh timestamp there is precisely the bug: a 180-second rest with ten seconds left
    // restarted at three and a half minutes.
    startedAt.current ??= Date.now()
    const start = startedAt.current

    const timer = setInterval(() => {
      setRemaining(rest.seconds + added - Math.floor((Date.now() - start) / 1000))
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
      <span
        aria-hidden
        className={`min-w-[62px] font-mono text-[23px] font-bold tabular-nums ${
          isUp ? 'text-ok' : 'text-signal'
        }`}
      >
        {formatDuration(Math.max(remaining, 0))}
      </span>

      <p className="text-dim flex-1 text-[10.5px] leading-[1.4]" aria-hidden>
        {isUp ? 'Rest is up — go when you are ready.' : rest?.label}
      </p>

      {/* One message, at the one moment worth interrupting for. */}
      <p role="status" aria-live="polite" className="sr-only">
        {rest && isUp ? 'Rest is up.' : ''}
      </p>

      {rest && (
        <>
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
        </>
      )}
    </div>
  )
}
