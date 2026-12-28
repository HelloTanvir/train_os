'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  hasStartingLoad,
  nextStartingLoad,
  type StartingLoadFit,
  type StartingLoadTarget,
} from '@/lib/program/starting-load'
import { isPersonalRecord, type WorkingSet } from '@/lib/training/e1rm'
import { isOfflineCopy } from '@/lib/offline/copies'
import { volumeLoad } from '@/lib/training/volume'
import { setLogInputSchema } from '@/lib/validation/session'
import {
  enqueueDeletion,
  enqueueSet,
  isDeletion,
  readDraft,
  readQueue,
  writeDraft,
  type SessionDraft,
} from './queue'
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

export interface SlotInput extends StartingLoadTarget {
  slotId: string
  exerciseId: string
  targetSets: number
  previous: { setNumber: number; weight: number; reps: number; rir: number }[]
  personalBest: WorkingSet | null
  /**
   * §7.8's prescription for today, where last session earned one. On a lift with no session yet,
   * where to start going by imported history.
   */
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

export interface SuggestedSet {
  /** Undefined when only the lifter can say: the first set of a loaded lift with no history. */
  weight: number | undefined
  reps: number | undefined
  /** How the set before suited a lift with no history. Null when there is nothing to say. */
  fit: StartingLoadFit | null
}

/** Whether this lift still has to find its weight. Once it has a history, that decides. */
export function isFindingLoad(slot: SlotInput): boolean {
  return slot.previous.length === 0 && hasStartingLoad(slot.equipment)
}

/**
 * What an empty row stands for: today's prescription, else what was done last time, else what
 * the set before it says.
 *
 * Today can ask for more sets than last session logged, and a set past the end of that list
 * repeats its last one. Without that the weight fell through to 0, and one tap logged it.
 *
 * The grid's placeholders and the tick both read this, so a tap logs the number on screen.
 */
export function suggestedSet(
  slot: SlotInput,
  sets: readonly LoggedSet[],
  index: number,
): SuggestedSet {
  const last = slot.previous[index] ?? slot.previous.at(-1)
  if (last) {
    return {
      weight: slot.suggestedWeight ?? last.weight,
      reps: slot.suggestedReps ?? last.reps,
      fit: null,
    }
  }

  const before = sets.slice(0, index).findLast((set) => set.done)
  if (!before) {
    return {
      weight: isFindingLoad(slot) ? slot.suggestedWeight : 0,
      reps: undefined,
      fit: null,
    }
  }

  const performed = {
    weight: Number(before.weight),
    reps: Number(before.reps),
    rir: Number(before.rir),
  }
  const { weight, fit } = nextStartingLoad(performed, slot)
  return {
    weight,
    reps: fit === 'FITS' ? performed.reps : slot.repRangeLow,
    fit: isFindingLoad(slot) ? fit : null,
  }
}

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

  // The draft holds blank rows too. Where another device has filled the prescription since,
  // they are surplus.
  for (let index = rows.length - 1; index >= 0 && rows.length > slot.targetSets; index -= 1) {
    const row = rows[index]
    if (row && !row.done && !row.weight && !row.reps && !row.rir) rows.splice(index, 1)
  }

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
  /**
   * Rows changed since the server was last asked, plus any still being sent when it was. What
   * the server or the draft says about them is out of date, so nothing may overwrite them.
   */
  const touched = useRef(new Set<string>())
  const restored = useRef(false)

  const slotsById = useMemo(() => new Map(slots.map((slot) => [slot.slotId, slot])), [slots])

  /*
   * Runs when the screen opens, to restore what the last visit left behind including part-typed
   * numbers, and again whenever the server's rows are refreshed, to take in what another device
   * did. The second case works from the rows on screen, not the draft.
   *
   * Merging here rather than remounting the screen is what keeps the rest timer, the finish
   * sheet and the field being typed into alive when the other device logs a set.
   */
  useEffect(() => {
    let cancelled = false

    Promise.all([readDraft(sessionId), readQueue(sessionId)])
      .then(([draft, queued]) => {
        if (cancelled) return

        const undone = new Set(queued.filter(isDeletion).map((entry) => entry.clientId))
        const unsent = new Set(
          queued.filter((entry) => !isDeletion(entry)).map((entry) => entry.clientId),
        )
        const opening = !restored.current
        restored.current = true
        if (opening && !draft && undone.size === 0) return

        setLog((current) =>
          current.map((slotLog) => {
            const saved = draft?.slots.find((entry) => entry.slotId === slotLog.slotId)
            const slot = slotsById.get(slotLog.slotId)
            if (!slot) return slotLog

            /*
             * Anything the user has already touched wins over the stored draft. The read is
             * asynchronous, and a lifter who reloads and immediately ticks set one would
             * otherwise watch that tick disappear a hundred and fifty milliseconds later
             * when a draft written before it resolved.
             */
            if (opening && slotLog.sets.some((set) => touched.current.has(set.clientId))) {
              return {
                ...slotLog,
                sets: slotLog.sets.map((set) =>
                  undone.has(set.clientId) && !touched.current.has(set.clientId)
                    ? { ...set, done: false, isPersonalRecord: false }
                    : set,
                ),
              }
            }

            const local = opening ? (saved?.sets ?? []) : slotLog.sets

            /*
             * A copy opened with no signal lists what the server had when it was saved, which is
             * usually nothing. Every set sent since would lose its tick, and every one undone
             * since would get it back, so what this phone last showed wins until a refresh.
             */
            const draftWins = opening && isOfflineCopy()
            const drawn = new Set(draftWins ? local.map((set) => set.clientId) : [])

            // The server still lists a set whose undo has not reached it yet.
            const logged = slot.logged.filter(
              (entry) =>
                !undone.has(entry.clientId) &&
                !touched.current.has(entry.clientId) &&
                !drawn.has(entry.clientId),
            )

            // A drafted tick only stands while its set is waiting to be sent. One that is
            // neither waiting nor on the server was undone from another device.
            const drafted = local.map((set) =>
              set.done &&
              !draftWins &&
              !unsent.has(set.clientId) &&
              !touched.current.has(set.clientId)
                ? { ...set, done: false, isPersonalRecord: false }
                : set,
            )

            const records = new Set(
              local.filter((set) => set.isPersonalRecord).map((set) => set.clientId),
            )
            return {
              slotId: slotLog.slotId,
              sets: buildSets({ ...slot, logged }, drafted).map((set) =>
                set.done && records.has(set.clientId) ? { ...set, isPersonalRecord: true } : set,
              ),
            }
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
                sets: slotLog.sets.map((set, position) => {
                  if (position !== index) return set
                  touched.current.add(set.clientId)
                  return { ...set, ...patch }
                }),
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

      const suggested = suggestedSet(slot, slotLog.sets, index)
      if (current.weight === '' && suggested.weight === undefined) {
        return {
          ok: false,
          reason: 'Weight first — this lift is new, so there is nothing to go on yet.',
        }
      }
      const weight = Number(current.weight || suggested.weight)
      const reps = Number(current.reps || suggested.reps || 0)
      const rir = Number(current.rir === '' ? slot.targetRir : current.rir)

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
   * best and next session's ghost values. The removal goes through the same queue as the set
   * did, so an undo with no signal is retried until it lands.
   */
  const undoSet = useCallback(
    (slotId: string, index: number) => {
      const entry = log.find((slotLog) => slotLog.slotId === slotId)?.sets[index]
      update(slotId, index, { done: false, isPersonalRecord: false })

      if (!entry) return
      void enqueueDeletion(sessionId, entry.clientId).then(() => drain())
    },
    [drain, log, sessionId, update],
  )

  /** Call before asking the server for its rows again. */
  const prepareRefresh = useCallback(async () => {
    touched.current.clear()
    for (const entry of await readQueue(sessionId)) touched.current.add(entry.clientId)
  }, [sessionId])

  const completed = log.flatMap((slotLog) => slotLog.sets.filter((set) => set.done))
  const totalSets = log.reduce((total, slotLog) => total + slotLog.sets.length, 0)
  const volume = volumeLoad(
    completed.map((set) => ({ weight: Number(set.weight || 0), reps: Number(set.reps || 0) })),
  )

  /** Sets this screen already shows as logged. An unticked row does not count: ticking it again on
      the other device brings back the same id. */
  const knownClientIds = useMemo(
    () =>
      new Set(
        log.flatMap((slotLog) => slotLog.sets.filter((set) => set.done).map((set) => set.clientId)),
      ),
    [log],
  )

  return {
    log,
    knownClientIds,
    restoring,
    prepareRefresh,
    syncState,
    update,
    completeSet,
    undoSet,
    drain,
    stats: { completed: completed.length, totalSets, volume },
  }
}
