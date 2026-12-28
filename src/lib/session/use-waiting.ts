'use client'

import { useEffect, useState } from 'react'
import { onWaitingChange, readWaiting, type WaitingWorkout } from './waiting'

/** This user's finished workouts that have not been sent. */
export function useWaiting(userId: string): WaitingWorkout[] {
  const [waiting, setWaiting] = useState<WaitingWorkout[]>([])

  useEffect(() => {
    let cancelled = false
    const read = () =>
      void readWaiting(userId).then((found) => {
        if (!cancelled) setWaiting(found)
      })

    read()
    const stop = onWaitingChange(read)
    return () => {
      cancelled = true
      stop()
    }
  }, [userId])

  return waiting
}
