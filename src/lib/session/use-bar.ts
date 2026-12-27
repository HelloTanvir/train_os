'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { BARS } from '@/lib/training/plates'
import type { Unit } from '@/lib/validation/domain'

/**
 * Choices made since the page opened. Read before storage, so that a browser refusing site data
 * still honours the choice until the page closes.
 */
const chosen = new Map<string, number>()
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function readBar(key: string, unit: Unit): number {
  const [standard] = BARS[unit]
  const inMemory = chosen.get(key)
  if (inMemory !== undefined) return inMemory

  try {
    const stored = Number(localStorage.getItem(key))
    return BARS[unit].includes(stored) ? stored : standard
  } catch {
    return standard
  }
}

/**
 * The bar used for one lift, remembered on this phone.
 *
 * Not on the server: it describes the gym this phone is in, changes nothing that is logged, and
 * has to be there with no signal. Kept per unit, since a 20 kg bar is not a 20 lb one.
 */
export function useBar(exerciseId: string, unit: Unit): [number, (bar: number) => void] {
  const key = `ledger:bar:${unit}:${exerciseId}`
  const bar = useSyncExternalStore(
    subscribe,
    () => readBar(key, unit),
    () => BARS[unit][0],
  )

  const setBar = useCallback(
    (next: number) => {
      chosen.set(key, next)
      try {
        localStorage.setItem(key, String(next))
      } catch {
        // Held in memory above.
      }
      for (const listener of listeners) listener()
    },
    [key],
  )

  return [bar, setBar]
}
