'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { isPersonalRecord, type WorkingSet } from '@/lib/training/e1rm'
import { volumeLoad } from '@/lib/training/volume'
import { setLogInputSchema } from '@/lib/validation/session'
import { enqueueSet, readDraft, writeDraft, type SessionDraft } from './queue'
import { useSetSync } from './use-set-sync'

export interface LoggedSet {
  clientId: string
  setNumber: number
  weight: string
  reps: string
  rir: string
  done: boolean
  isPersonalRecord: boolean
}

export interface SlotInput {
  slotId: string
  exerciseId: string
  targetSets: number
  previous: { setNumber: number; weight: number; reps: number; rir: number }[]
  personalBest: WorkingSet | null
  /** §7.8's prescription for today, where last session earned one. */
  suggestedWeight?: number | undefined
  suggestedReps?: number | undefined
  /** Sets already on the server for this session, from this device or another one. */
  logged: {
    clientId: string
    setNumber: number
    weight: number
    reps: number
    rir: number
  }[]
}

export interface SlotLog {
  slotId: string
  sets: LoggedSet[]
}

/**
 * Builds a slot's rows.
 *
 * A set already on the server wins over a local draft entry for the same position, because
 * a completed set is a fact and a draft is a half-typed intention. Anything the server does
 * not have falls back to the draft, which is what keeps a part-typed weight across a reload.
 */
function buildSets(slot: SlotInput, draft: readonly LoggedSet[] = []): LoggedSet[] {
  const byPosition = new Map(slot.logged.map((entry) => [entry.setNumber, entry]))
  const rows = Math.max(slot.targetSets, ...slot.logged.map((entry) => entry.setNumber), 0)

  return Array.from({ length: rows }, (_, index) => {
    const setNumber = index + 1
    const stored = byPosition.get(setNumber)

    if (stored) {
      return {
        clientId: stored.clientId,
        setNumber,
        weight: String(stored.weight),
        reps: String(stored.reps),
        rir: String(stored.rir),
        done: true,
        isPersonalRecord: false,
      }
    }

    const restored = draft[index]
    if (restored && !restored.done) return restored

    return {
      clientId: restored?.clientId ?? crypto.randomUUID(),
      setNumber,
      weight: '',
      reps: '',
      rir: '',
      done: false,
      isPersonalRecord: false,
    }
  })
}

/**
 * The state behind the logging grid.
 *
 * The rule that shapes all of it: a tick must land immediately. React state updates first,
 * IndexedDB second, the network third and never on the critical path — this is the
 * interaction the app is used for, hundreds of times a week, standing up, one-handed,
 * frequently with no signal.
 */
export function useSessionLog(sessionId: string, slots: readonly SlotInput[]) {
  const [log, setLog] = useState<SlotLog[]>(() =>
    slots.map((slot) => ({ slotId: slot.slotId, sets: buildSets(slot) })),
  )
  const [restoring, setRestoring] = useState(true)
  const { state: syncState, drain } = useSetSync(sessionId)

  const slotsById = useMemo(() => new Map(slots.map((slot) => [slot.slotId, slot])), [slots])

  // Restore whatever the last visit left behind, including part-typed numbers.
  useEffect(() => {
    let cancelled = false

    readDraft(sessionId)
      .then((draft) => {
        if (cancelled || !draft) return
        setLog((current) =>
          current.map((slotLog) => {
            const saved = draft.slots.find((entry) => entry.slotId === slotLog.slotId)
            const slot = slotsById.get(slotLog.slotId)
            if (!saved || !slot) return slotLog
            return { slotId: slotLog.slotId, sets: buildSets(slot, saved.sets) }
          }),
        )
      })
      .finally(() => {
        if (!cancelled) setRestoring(false)
      })

    return () => {
      cancelled = true
    }
  }, [sessionId, slotsById])

  const persistDraft = useCallback(
    (next: SlotLog[]) => {
      const draft: SessionDraft = { sessionId, updatedAt: Date.now(), slots: next }
      void writeDraft(draft)
    },
    [sessionId],
  )

  const update = useCallback(
    (slotId: string, index: number, patch: Partial<LoggedSet>) => {
      setLog((current) => {
        const next = current.map((slotLog) =>
          slotLog.slotId === slotId
            ? {
                ...slotLog,
                sets: slotLog.sets.map((set, position) =>
                  position === index ? { ...set, ...patch } : set,
                ),
              }
            : slotLog,
        )
        persistDraft(next)
        return next
      })
    },
    [persistDraft],
  )

  /**
   * Completes a set. Empty fields fall back to what the user did last time, because the
   * common case in a gym is repeating last session's numbers and typing them again is
   * friction with no information in it.
   */
  const completeSet = useCallback(
    (slotId: string, index: number): boolean => {
      const slot = slotsById.get(slotId)
      const slotLog = log.find((entry) => entry.slotId === slotId)
      const current = slotLog?.sets[index]
      if (!slot || !current) return false

      const ghost = slot.previous[index]
      // Falls back to what the app is prescribing today, which is what the placeholder shows,
      // so a tick with nothing typed logs the number the user was looking at.
      const weight = Number(current.weight || slot.suggestedWeight || ghost?.weight || 0)
      const reps = Number(current.reps || slot.suggestedReps || ghost?.reps || 0)
      const rir = Number(current.rir === '' ? (ghost?.rir ?? 2) : current.rir)

      if (!Number.isFinite(weight) || !Number.isFinite(reps) || reps < 1) return false

      const performed: WorkingSet = { weight, reps, rir }
      const beatsBest = slot.personalBest ? isPersonalRecord(performed, slot.personalBest) : false

      const entry = setLogInputSchema.safeParse({
        clientId: current.clientId,
        exerciseId: slot.exerciseId,
        programSlotId: slot.slotId,
        setNumber: current.setNumber,
        weight,
        reps,
        rir,
        isWarmup: false,
        completedAt: new Date(),
      })

      // Validated here rather than only on the server, because a set that fails validation
      // must not be ticked: the interface would say it was logged, and the value would sit in
      // the queue being rejected on every drain.
      if (!entry.success) return false

      update(slotId, index, {
        weight: String(weight),
        reps: String(reps),
        rir: String(rir),
        done: true,
        isPersonalRecord: beatsBest,
      })

      void enqueueSet(sessionId, entry.data).then(() => drain())

      return true
    },
    [drain, log, sessionId, slotsById, update],
  )

  const undoSet = useCallback(
    (slotId: string, index: number) => {
      update(slotId, index, { done: false, isPersonalRecord: false })
    },
    [update],
  )

  const completed = log.flatMap((slotLog) => slotLog.sets.filter((set) => set.done))
  const totalSets = log.reduce((total, slotLog) => total + slotLog.sets.length, 0)
  const volume = volumeLoad(
    completed.map((set) => ({ weight: Number(set.weight || 0), reps: Number(set.reps || 0) })),
  )

  const knownClientIds = useMemo(
    () => new Set(log.flatMap((slotLog) => slotLog.sets.map((set) => set.clientId))),
    [log],
  )

  return {
    log,
    knownClientIds,
    restoring,
    syncState,
    update,
    completeSet,
    undoSet,
    drain,
    stats: { completed: completed.length, totalSets, volume },
  }
}
