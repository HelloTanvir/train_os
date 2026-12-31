'use client'

import { useCallback, useEffect, useState } from 'react'
import { hasUnstoredEntries, readQueue } from './queue'
import { sendSets } from './send'

/**
 * `unstored` is `offline` with nothing on the phone to fall back on: closing the page loses it.
 * `gone` means it was cancelled or deleted on another device.
 * `blocked` means a different workout is open elsewhere, so this one stays here until it is done.
 */
export type SyncState = 'synced' | 'pending' | 'offline' | 'unstored' | 'blocked' | 'gone'

/** How long to wait before retrying a send that failed. */
export const RETRY_MS = 8000

/**
 * Sends whatever the offline queue is holding.
 *
 * Retries on a timer as well as on the browser's `online` event: the event does not fire when
 * a connection recovers from being merely useless rather than absent, which is most of what a
 * gym basement produces.
 */
export function useSetSync(sessionId: string) {
  const [state, setState] = useState<SyncState>('synced')

  /** Resolves true when the queue is empty afterwards — i.e. everything reached the server. */
  const drain = useCallback(async (): Promise<boolean> => {
    if ((await readQueue(sessionId)).length > 0) setState('pending')
    const outcome = await sendSets(sessionId)
    if (outcome === 'failed') setState(hasUnstoredEntries(sessionId) ? 'unstored' : 'offline')
    else setState(outcome)
    return outcome === 'synced'
  }, [sessionId])

  useEffect(() => {
    const onOnline = () => void drain()
    window.addEventListener('online', onOnline)

    // Deferred rather than called inline: draining sets state, and an effect body is not the
    // place for that.
    const initial = setTimeout(() => void drain(), 0)
    const timer = setInterval(() => void drain(), RETRY_MS)

    return () => {
      window.removeEventListener('online', onOnline)
      clearTimeout(initial)
      clearInterval(timer)
    }
  }, [drain])

  return { state, drain }
}
