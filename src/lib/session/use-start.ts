'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { isKept } from '@/lib/offline/copies'
import { sendStart, type StartOutcome } from './send'
import {
  forgetNextSession,
  forgetWaiting,
  keepWaiting,
  nextSessionId,
  sessionPath,
} from './waiting'

/** A gym's signal often hangs rather than failing. The same wait as public/sw.js gives a page. */
const PATIENCE_MS = 4000

const outOfPatience = () =>
  new Promise<StartOutcome>((resolve) =>
    setTimeout(() => resolve({ status: 'failed' }), PATIENCE_MS),
  )

/** Starts a planned workout, from the phone's own copy when the server does not answer. */
export function useStart(userId: string) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  /** `startedAt` is for a workout done on an earlier day. */
  const start = (programDayId: string, weekIndex: number, startedAt = new Date()) =>
    startTransition(async () => {
      setError(null)
      const sessionId = await nextSessionId(userId, programDayId, weekIndex)
      const planned = { programDayId, weekIndex, startedAt }
      const workout = { sessionId, userId, start: planned }
      // Kept first, so a start whose reply is lost is sent again under the same id.
      const kept = await keepWaiting(workout)
      const outcome = await Promise.race([sendStart(workout), outOfPatience()])

      if (outcome.status === 'sent') {
        router.push(sessionPath(sessionId))
        return
      }
      if (outcome.status === 'blocked') {
        await forgetWaiting(sessionId, 'start')
        router.push(sessionPath(outcome.openSessionId))
        return
      }

      if (outcome.status === 'gone') {
        await forgetNextSession()
        setError('Your plan changed on another device. This is the latest.')
        router.refresh()
        return
      }

      const path = sessionPath(sessionId, planned)
      if (kept && (await isKept(path))) {
        // A full load, because the router would wait behind a request that is still hanging.
        window.location.href = path
        return
      }
      await forgetWaiting(sessionId, 'start')
      setError('No signal, and this workout is not saved on your phone yet.')
    })

  return { start, pending, error }
}
