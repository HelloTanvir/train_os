'use client'

import { useEffect, useState } from 'react'
import { readWaitingSession } from './waiting'

const CHECK_MS = 10_000

/**
 * Whole minutes since the workout started, or null while that is not known.
 *
 * A workout started with no signal is not on the server, so its start comes from the phone. It is
 * remembered after that, because the phone forgets it as soon as the server has it.
 */
export function useMinutesIn(sessionId: string, savedStart: string | undefined): number | null {
  const [phoneStart, setPhoneStart] = useState<number>()
  const [now, setNow] = useState<number>()
  const start = savedStart === undefined ? phoneStart : Date.parse(savedStart)

  useEffect(() => {
    if (savedStart !== undefined) return
    let cancelled = false
    void readWaitingSession(sessionId).then((workout) => {
      if (!cancelled && workout?.start) setPhoneStart(workout.start.startedAt.getTime())
    })
    return () => {
      cancelled = true
    }
  }, [sessionId, savedStart])

  // Read on the phone only: the server's clock would be in the saved copy of the page.
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const first = setTimeout(tick)
    const timer = setInterval(tick, CHECK_MS)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [])

  if (start === undefined || now === undefined) return null
  return Math.max(0, Math.floor((now - start) / 60_000))
}
