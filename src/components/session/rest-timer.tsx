'use client'

import { useEffect, useState } from 'react'
import { Bell, BellOff } from 'lucide-react'
import { formatDuration } from '@/lib/format'
import { alertRestUp, useRestAlertMuted, useScreenOn } from '@/lib/session/rest-alert'
import type { Rest } from '@/lib/session/use-rest'
import { useRestPush } from '@/lib/session/use-rest-push'

/** Past this, the user has come back to a rest that ended without them, and a beep is noise. */
const LATE_MS = 2000

/** Small enough to fine-tune, and two taps for the half minute people usually want. */
const STEP_SECONDS = 15

/**
 * The rest countdown, pinned above the navigation.
 *
 * Counts down from a timestamp taken once, rather than by decrementing on every tick: a
 * phone screen locked in a gym stops firing intervals, and a decrementing timer would come
 * back showing a rest that had barely moved. The time last read can be from before a new rest
 * began, so it never counts as earlier than that start. Remounting for each rest also reset it, but
 * the bar then appeared and vanished without its slide.
 *
 * The two step buttons move the end. Working the end out again when a button is tapped once
 * restarted the whole rest — a lifter at 0:10 asking for more got three and a half minutes.
 * Time added after rest is up counts from the tap.
 *
 * Nothing here is announced continuously. `<output>` is an implicit live region, so the
 * digits used to be read aloud once a second for the length of an entire rest, cutting off
 * every other announcement the user was trying to hear. The digits are now hidden from
 * assistive technology and a single polite message marks the one moment that matters.
 */
export function RestTimer({
  rest,
  next,
  onChange,
}: {
  rest: Rest | null
  /** What the rest is before, such as `Bench press, set 2 · 60 kg × 8`. */
  next: string | null
  /** The rest made longer or shorter, or null once it is skipped. */
  onChange: (rest: Rest | null) => void
}) {
  const [now, setNow] = useState(() => Date.now())
  const [muted, setMuted] = useRestAlertMuted()
  const resting = rest !== null
  const endsAt = rest ? rest.startedAt + rest.seconds * 1000 : 0
  const remaining = Math.ceil((endsAt - Math.max(now, rest?.startedAt ?? 0)) / 1000)

  useEffect(() => {
    if (!resting) return

    let alerted = false
    const timer = setInterval(() => {
      setNow(Date.now())
      const left = endsAt - Date.now()
      if (left > 0 || alerted) return
      alerted = true
      if (left > -LATE_MS) alertRestUp()
    }, 250)

    return () => clearInterval(timer)
  }, [resting, endsAt])

  useRestPush(resting && !muted ? endsAt : null)

  const moveEnd = (seconds: number) => {
    if (!rest) return
    const tappedAt = Date.now()
    const end = Math.max(Math.max(endsAt, tappedAt) + seconds * 1000, tappedAt)
    setNow(tappedAt)
    onChange({ ...rest, seconds: (end - rest.startedAt) / 1000 })
  }

  const isUp = remaining <= 0
  useScreenOn(resting && !isUp)

  const highlighted = resting && isUp
  const buttonClass = `flex h-11 min-w-12 items-center justify-center rounded-lg border px-2.5 text-[13px] font-semibold tabular-nums disabled:opacity-40 ${
    highlighted ? 'border-ink text-ink' : 'border-line text-bone'
  }`

  return (
    <div
      className={`fixed inset-x-0 bottom-[calc(52px+env(safe-area-inset-bottom))] z-20 mx-auto max-w-[460px] border-t px-4 pt-2.5 pb-3 transition-transform duration-300 ${
        highlighted ? 'bg-ok border-ok' : 'bg-raise border-line'
      } ${rest ? 'translate-y-0' : 'translate-y-[200%]'}`}
      aria-hidden={rest ? undefined : true}
    >
      {rest && !isUp && (
        <div
          aria-hidden
          className="bg-signal absolute top-[-2px] left-0 h-[3px]"
          style={{ width: `${Math.min(remaining / rest.seconds, 1) * 100}%` }}
        />
      )}

      <p className={`truncate text-[12.5px] ${highlighted ? 'text-ink' : 'text-dim'}`}>
        {isUp ? 'Rest is up.' : 'Rest'}
        {next && (isUp ? ` Next: ${next}` : `, then ${next}`)}
      </p>

      {rest?.reason && !isUp && <p className="text-dim mt-0.5 text-[11px]">{rest.reason}</p>}

      {/* One message, at the one moment worth interrupting for. */}
      <p role="status" aria-live="polite" className="sr-only">
        {highlighted ? 'Rest is up.' : ''}
      </p>

      {rest && (
        <div className="mt-1.5 flex items-center gap-2">
          <span
            aria-hidden
            className={`mr-auto font-mono text-[30px] leading-none font-bold tabular-nums ${
              highlighted ? 'text-ink' : 'text-signal'
            }`}
          >
            {formatDuration(Math.max(remaining, 0))}
          </span>
          <button
            type="button"
            aria-label="Rest alert"
            aria-pressed={!muted}
            onClick={() => setMuted(!muted)}
            className={buttonClass}
          >
            {muted ? <BellOff size={18} aria-hidden /> : <Bell size={18} aria-hidden />}
          </button>
          <button
            type="button"
            aria-label={`${STEP_SECONDS} seconds less rest`}
            disabled={isUp}
            onClick={() => moveEnd(-STEP_SECONDS)}
            className={buttonClass}
          >
            −{STEP_SECONDS}
          </button>
          <button
            type="button"
            aria-label={`${STEP_SECONDS} seconds more rest`}
            onClick={() => moveEnd(STEP_SECONDS)}
            className={buttonClass}
          >
            +{STEP_SECONDS}
          </button>
          <button type="button" onClick={() => onChange(null)} className={buttonClass}>
            {isUp ? 'Close' : 'Skip'}
          </button>
        </div>
      )}
    </div>
  )
}
