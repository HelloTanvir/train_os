'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { isPersonalRecord, type WorkingSet } from '@/lib/training/e1rm'
import { volumeLoad } from '@/lib/training/volume'
import { setLogInputSchema } from '@/lib/validation/session'
import { dequeueSet, enqueueSet, readDraft, writeDraft, type SessionDraft } from './queue'
import { deleteSetAction } from './actions'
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

/** Why a tick did not take, so the interface can say so instead of appearing broken. */
export type CompleteResult = { ok: true } | { ok: false; reason: string }

/**
 * Builds a slot's rows.
 *
 * A set already on the server wins over a local draft entry for the same position, because
 * a completed set is a fact and a draft is a half-typed intention. Anything the server does
 * not have falls back to the draft, which is what keeps a part-typed weight across a reload.
 */
function buildSets(slot: SlotInput, draft: readonly LoggedSet[] = []): LoggedSet[] {
  const asRow = (entry: SlotInput['logged'][number]): LoggedSet => ({
    clientId: entry.clientId,
    setNumber: entry.setNumber,
    weight: String(entry.weight),
    reps: String(entry.reps),
    rir: String(entry.rir),
    done: true,
    isPersonalRecord: false,
  })

  /*
   * Keyed by clientId, not by set number. Two devices logging the same session offline both
   * produce a "set 1", and keying by position showed one row while the server held two —
   * the grid's totals and the personal-best query then disagreed with each other. Every
   * distinct server row gets a row here, so a duplicate is visible and can be undone.
   */
  const rows: LoggedSet[] = slot.logged.map(asRow)
  const onServer = new Set(rows.map((row) => row.clientId))

  // A draft entry the server has not seen is either half-typed or logged-but-unsent. Both
  // are kept: dropping the second re-logs a completed set later with last week's numbers.
  for (const entry of draft) {
    if (!onServer.has(entry.clientId)) rows.push(entry)
  }

  rows.sort((a, b) => a.setNumber - b.setNumber)

  // Pad out to the prescription so there is always somewhere to log the next set.
  for (let setNumber = rows.length + 1; setNumber <= slot.targetSets; setNumber += 1) {
    rows.push({
      clientId: crypto.randomUUID(),
      setNumber,
      weight: '',
      reps: '',
      rir: '',
      done: false,
      isPersonalRecord: false,
    })
  }

  return rows.map((row, index) => ({ ...row, setNumber: index + 1 }))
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

            /*
             * Anything the user has already touched wins over the stored draft. The read is
             * asynchronous, and a lifter who reloads and immediately ticks set one would
             * otherwise watch that tick disappear a hundred and fifty milliseconds later
             * when a draft written before it resolved.
             */
            const touched = slotLog.sets.some(
              (set) => set.done || set.weight !== '' || set.reps !== '' || set.rir !== '',
            )
            if (touched) return slotLog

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
    (slotId: string, index: number): CompleteResult => {
      const slot = slotsById.get(slotId)
      const slotLog = log.find((entry) => entry.slotId === slotId)
      const current = slotLog?.sets[index]
      if (!slot || !current) return { ok: false, reason: 'That set is no longer here.' }

      const ghost = slot.previous[index]
      // Falls back to what the app is prescribing today, which is what the placeholder shows,
      // so a tick with nothing typed logs the number the user was looking at.
      const weight = Number(current.weight || slot.suggestedWeight || ghost?.weight || 0)
      const reps = Number(current.reps || slot.suggestedReps || ghost?.reps || 0)
      const rir = Number(current.rir === '' ? (ghost?.rir ?? 2) : current.rir)

      // Says why. A first exposure has no history to fall back on, so a tick with the reps
      // field empty used to do nothing at all — no tick, no timer, no message — and the
      // obvious conclusion was that the app was broken.
      if (!Number.isFinite(reps) || reps < 1) {
        return {
          ok: false,
          reason: 'Reps first — there is nothing from last time to fall back on.',
        }
      }
      if (!Number.isFinite(weight) || weight < 0) {
        return { ok: false, reason: 'That weight is not a number.' }
      }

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
      if (!entry.success) {
        return {
          ok: false,
          reason: entry.error.issues[0]?.message ?? 'Those numbers are outside what Ledger takes.',
        }
      }

      update(slotId, index, {
        weight: String(weight),
        reps: String(reps),
        rir: String(rir),
        done: true,
        isPersonalRecord: beatsBest,
      })

      void enqueueSet(sessionId, entry.data).then(() => drain())

      return { ok: true }
    },
    [drain, log, sessionId, slotsById, update],
  )

  /**
   * Un-ticks a set, and takes it back off the server too.
   *
   * Local-only undo left the SetLog row in place, so the set came back ticked on the next
   * reload or realtime refresh — and went on counting toward the volume total, the personal
   * best and next session's ghost values. Removing it from the queue as well covers the case
   * where it had not been sent yet.
   */
  const undoSet = useCallback(
    (slotId: string, index: number) => {
      const entry = log.find((slotLog) => slotLog.slotId === slotId)?.sets[index]
      update(slotId, index, { done: false, isPersonalRecord: false })

      if (!entry) return
      void dequeueSet(sessionId, entry.clientId)
      void deleteSetAction(sessionId, entry.clientId)
    },
    [log, sessionId, update],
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
