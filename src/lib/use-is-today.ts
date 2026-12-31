'use client'

import { useSyncExternalStore } from 'react'

const never = () => () => {}

/**
 * Whether an instant falls on today's date where the phone is.
 *
 * Asked on the phone because the server does not know its time zone, and because Today is also
 * opened from a copy saved on another day.
 */
export function useIsToday(instant: string | undefined): boolean {
  return useSyncExternalStore(
    never,
    () => instant !== undefined && new Date(instant).toDateString() === new Date().toDateString(),
    () => false,
  )
}
