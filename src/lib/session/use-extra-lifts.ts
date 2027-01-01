'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { getExtraLiftAction } from './actions'
import { bareExtraSlot, extraSlotId, type LiftOption } from './extra-lifts'
import { addExtraLift, readExtraLifts, removeExtraLift } from './queue'
import type { SessionSlotView } from './session-slots'

/**
 * The day's slots, with the lifts the user added to it on this phone.
 *
 * The server knows an added lift only from its sets, so until one is logged the phone remembers it.
 * `ready` is false until the phone has been read: the log restores sets by slot, and would drop the
 * ones of a lift it had not heard of.
 */
export function useExtraLifts(
  sessionId: string,
  weekIndex: number,
  planned: readonly SessionSlotView[],
  options: readonly LiftOption[],
) {
  const [added, setAdded] = useState<SessionSlotView[] | null>(null)
  const targetRir = planned[0]?.targetRir ?? 2
  const unit = planned[0]?.unit ?? 'KG'
  const gym = planned[0]?.gym ?? null

  /** Its history and guide, once they arrive. With no signal it stays as it is. */
  const fillIn = useCallback(
    (exerciseId: string) => {
      getExtraLiftAction(exerciseId, weekIndex)
        .then((full) => {
          if (!full) return
          setAdded((current) =>
            (current ?? []).map((slot) => (slot.slotId === full.slotId ? full : slot)),
          )
        })
        .catch(() => undefined)
    },
    [weekIndex],
  )

  useEffect(() => {
    let cancelled = false
    void readExtraLifts(sessionId).then((ids) => {
      if (cancelled) return
      const known = options.filter((option) => ids.includes(option.id))
      setAdded(known.map((option) => bareExtraSlot(option, { targetRir, unit, gym })))
      for (const { id } of known) fillIn(id)
    })
    return () => {
      cancelled = true
    }
    // Read once per session. The rest only changes when the server refreshes the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  const addLift = useCallback(
    (option: LiftOption): string => {
      const slotId = extraSlotId(option.id)
      setAdded((current) => {
        const slots = current ?? []
        if (slots.some((slot) => slot.slotId === slotId)) return slots
        return [...slots, bareExtraSlot(option, { targetRir, unit, gym })]
      })
      void addExtraLift(sessionId, option.id)
      fillIn(option.id)
      return slotId
    },
    [fillIn, gym, sessionId, targetRir, unit],
  )

  /** For one added by mistake. One with sets logged is on the server's list and stays. */
  const removeLift = useCallback(
    (exerciseId: string) => {
      setAdded((current) => (current ?? []).filter((slot) => slot.exerciseId !== exerciseId))
      void removeExtraLift(sessionId, exerciseId)
    },
    [sessionId],
  )

  const slots = useMemo(() => {
    const onServer = new Set(planned.map((slot) => slot.slotId))
    return [...planned, ...(added ?? []).filter((slot) => !onServer.has(slot.slotId))]
  }, [added, planned])

  return { slots, ready: added !== null, addLift, removeLift }
}
