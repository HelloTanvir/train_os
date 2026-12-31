'use client'

import { useSyncExternalStore } from 'react'

const never = () => () => {}

const format = (instant: string, timeZone?: string) =>
  new Date(instant).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(timeZone && { timeZone }),
  })

/** The date where the phone is. The server can only guess, and a late workout is on the wrong day. */
export function LocalDate({ instant }: { instant: string }) {
  return useSyncExternalStore(
    never,
    () => format(instant),
    () => format(instant, 'UTC'),
  )
}
