'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { SetLogInput } from '@/lib/validation/session'
import { deleteSetAction, syncSetsAction } from './actions'
import { hasUnstoredEntries, isDeletion, readQueue, removeQueued } from './queue'

/** `unstored` is `offline` with nothing on the phone to fall back on: closing the page loses it. */
export type SyncState = 'synced' | 'pending' | 'offline' | 'unstored'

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

  /** Resolves true when the queue is empty afterwards — i.e. everything reached the server. */
  const drain = useCallback(async (): Promise<boolean> => {
    if (draining.current) return false
    draining.current = true
    const stalled = () => setState(hasUnstoredEntries(sessionId) ? 'unstored' : 'offline')

    try {
      const queued = await readQueue(sessionId)
      if (queued.length === 0) {
        setState('synced')
        return true
      }

      setState('pending')

      const sets: SetLogInput[] = []
      for (const entry of queued) {
        if (!isDeletion(entry)) {
          sets.push(entry)
          continue
        }

        const result = await deleteSetAction(sessionId, entry.clientId)
        if (result.error) {
          stalled()
          return false
        }
        await removeQueued(sessionId, [entry])
      }

      if (sets.length > 0) {
        const result = await syncSetsAction({ sessionId, sets })
        if (result.error) {
          stalled()
          return false
        }
        await removeQueued(sessionId, sets)
      }

      // Something logged or undone while this was sending is still waiting for the next drain,
      // and finishing the session relies on this answer.
      const empty = (await readQueue(sessionId)).length === 0
      setState(empty ? 'synced' : 'pending')
      return empty
    } catch {
      stalled()
      return false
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
