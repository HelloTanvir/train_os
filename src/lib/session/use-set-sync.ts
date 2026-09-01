'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { SetLogInput } from '@/lib/validation/session'
import { syncSetsAction } from './actions'
import { readQueue, removeQueued } from './queue'

export type SyncState = 'synced' | 'pending' | 'offline'

/** How long to wait before retrying a drain that failed. */
const RETRY_MS = 8000

/**
 * Sends whatever the offline queue is holding.
 *
 * Drains are guarded by a ref rather than by state, because two overlapping drains would read
 * the same queue and send the same sets twice. The write is idempotent so that would be
 * survivable, but a guard is cheaper than relying on it.
 *
 * Retries on a timer as well as on the browser's `online` event: the event does not fire when
 * a connection recovers from being merely useless rather than absent, which is most of what a
 * gym basement produces.
 */
export function useSetSync(sessionId: string) {
  const [state, setState] = useState<SyncState>('synced')
  const draining = useRef(false)

  const drain = useCallback(async () => {
    if (draining.current) return
    draining.current = true

    try {
      const queued: SetLogInput[] = await readQueue(sessionId)
      if (queued.length === 0) {
        setState('synced')
        return
      }

      setState('pending')
      const result = await syncSetsAction({ sessionId, sets: queued })

      if (result.error) {
        setState('offline')
        return
      }

      await removeQueued(
        sessionId,
        queued.map((entry) => entry.clientId),
      )
      setState('synced')
    } catch {
      setState('offline')
    } finally {
      draining.current = false
    }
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
