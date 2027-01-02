'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { z } from 'zod'
import type { RestLength } from './next-set'

const REST_KEY = 'ledger:rest'

const restSchema = z.object({
  sessionId: z.string(),
  startedAt: z.number(),
  /** From the start to the end, including any time added or taken off since. */
  seconds: z.number().nonnegative(),
  /** Why it is not the planned rest, if it is not. */
  reason: z.string().optional(),
})

export type Rest = Omit<z.infer<typeof restSchema>, 'sessionId'>

/** Read from storage once, then held here, so a browser refusing site data still has a timer. */
let current: z.infer<typeof restSchema> | null | undefined
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function readRest() {
  if (current !== undefined) return current
  try {
    const stored = restSchema.safeParse(JSON.parse(localStorage.getItem(REST_KEY) ?? 'null'))
    current = stored.success ? stored.data : null
  } catch {
    current = null
  }
  return current
}

/**
 * The rest under way in this workout.
 *
 * Kept on the phone as a start and a length, so a look at another tab, a reload or the browser
 * closing the page to save memory does not lose it. Only the latest rest is kept, and one from
 * another workout is ignored.
 */
export function useRest(sessionId: string) {
  const stored = useSyncExternalStore(subscribe, readRest, () => null)

  const setRest = useCallback(
    (rest: Rest | null) => {
      current = rest && { ...rest, sessionId }
      try {
        if (current) localStorage.setItem(REST_KEY, JSON.stringify(current))
        else localStorage.removeItem(REST_KEY)
      } catch {
        // Held in memory above.
      }
      for (const listener of listeners) listener()
    },
    [sessionId],
  )

  const startRest = useCallback(
    (length: RestLength) => setRest({ ...length, startedAt: Date.now() }),
    [setRest],
  )

  return { rest: stored?.sessionId === sessionId ? stored : null, startRest, setRest }
}
