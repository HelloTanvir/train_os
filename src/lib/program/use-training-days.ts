'use client'

import { useSyncExternalStore } from 'react'
import { missedTrainingDays, trainingDayAfter } from './training-days'

const never = () => () => {}

// Both are asked on the phone, which knows its own date, and a saved copy can be from another day.

/** The next training day, and whether today is a day off. Undefined when no days were chosen. */
export function useNextTrainingDay(trainingDays: readonly number[]) {
  const today = useSyncExternalStore(
    never,
    () => new Date().getDay(),
    () => undefined,
  )
  const next = trainingDayAfter(trainingDays, new Date())
  if (today === undefined || next === undefined) return undefined
  return { day: next, isDayOff: !trainingDays.includes(today) }
}

/** How many chosen days have gone by since `since`, or `otherwise` when none were chosen. */
export function useMissedCount(
  trainingDays: readonly number[],
  since: string | undefined,
  otherwise: number,
): number {
  const isFixed = trainingDays.length > 0 && since !== undefined
  return useSyncExternalStore(
    never,
    () => (isFixed ? missedTrainingDays(trainingDays, new Date(since), new Date()) : otherwise),
    () => (isFixed ? 0 : otherwise),
  )
}
