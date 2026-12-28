'use client'

import { useEffect, useState } from 'react'
import { onWaitingChange, readWaiting, type WaitingWorkout } from './waiting'

/** This user's workouts the server has not fully heard about. Null until the phone has been read. */
export function useWaiting(userId: string): WaitingWorkout[] | null {
  const [waiting, setWaiting] = useState<WaitingWorkout[] | null>(null)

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
