'use client'

import { useEffect, useState } from 'react'
import { Bell, BellOff } from 'lucide-react'
import { formatDuration } from '@/lib/format'
import { alertRestUp, useRestAlertMuted, useScreenOn } from '@/lib/session/rest-alert'
import { useRestPush } from '@/lib/session/use-rest-push'

/** Past this, the user has come back to a rest that ended without them, and a beep is noise. */
const LATE_MS = 2000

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
 * current time is only ever read as the rest starts, in an effect or on a tap.
 *
 * +30s moves the end. Working the end out again when the button is tapped once restarted the
 * whole rest — a lifter at 0:10 asking for thirty more seconds got three and a half minutes.
 * Tapped after rest is up, it counts from the tap.
 *
 * Nothing here is announced continuously. `<output>` is an implicit live region, so the
 * digits used to be read aloud once a second for the length of an entire rest, cutting off
 * every other announcement the user was trying to hear. The digits are now hidden from
 * assistive technology and a single polite message marks the one moment that matters.
 */
export function RestTimer({ rest, onDismiss }: { rest: RestState | null; onDismiss: () => void }) {
  const [remaining, setRemaining] = useState(rest?.seconds ?? 0)
  const [muted, setMuted] = useRestAlertMuted()
  const [endsAt, setEndsAt] = useState(() => (rest ? Date.now() + rest.seconds * 1000 : 0))
  const resting = rest !== null

  useEffect(() => {
    if (!resting) return

    let alerted = false
    const timer = setInterval(() => {
      const left = endsAt - Date.now()
      setRemaining(Math.ceil(left / 1000))
      if (left > 0 || alerted) return
      alerted = true
      if (left > -LATE_MS) alertRestUp()
    }, 250)

    return () => clearInterval(timer)
  }, [resting, endsAt])

  useRestPush(resting && !muted ? endsAt : null)

  const addThirty = () => {
    const now = Date.now()
    const next = Math.max(endsAt, now) + 30_000
    setEndsAt(next)
    setRemaining(Math.ceil((next - now) / 1000))
  }

  const isUp = remaining <= 0
  useScreenOn(resting && !isUp)

  const highlighted = resting && isUp
  const buttonClass = `rounded-md border px-2.5 py-1.5 text-[10.5px] font-semibold ${
    highlighted ? 'border-ink text-ink' : 'border-line text-bone'
  }`

  return (
    <div
      className={`fixed inset-x-0 bottom-[calc(52px+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-[460px] items-center gap-3 border-t px-4 py-3 transition-transform duration-300 ${
        highlighted ? 'bg-ok border-ok' : 'bg-raise border-signal'
      } ${rest ? 'translate-y-0' : 'translate-y-[200%]'}`}
      aria-hidden={rest ? undefined : true}
    >
      <span
        aria-hidden
        className={`min-w-[62px] font-mono text-[23px] font-bold tabular-nums ${
          highlighted ? 'text-ink' : 'text-signal'
        }`}
      >
        {formatDuration(Math.max(remaining, 0))}
      </span>

      <p
        className={`flex-1 text-[10.5px] leading-[1.4] ${highlighted ? 'text-ink' : 'text-dim'}`}
        aria-hidden
      >
        {isUp ? 'Rest is up — go when you are ready.' : rest?.label}
      </p>

      {/* One message, at the one moment worth interrupting for. */}
      <p role="status" aria-live="polite" className="sr-only">
        {highlighted ? 'Rest is up.' : ''}
      </p>

      {rest && (
        <>
          <button
            type="button"
            aria-label="Rest alert"
            aria-pressed={!muted}
            onClick={() => setMuted(!muted)}
            className={buttonClass}
          >
            {muted ? <BellOff size={16} aria-hidden /> : <Bell size={16} aria-hidden />}
          </button>
          <button type="button" onClick={addThirty} className={buttonClass}>
            +30s
          </button>
          <button type="button" onClick={onDismiss} className={buttonClass}>
            Skip
          </button>
        </>
      )}
    </div>
  )
}
