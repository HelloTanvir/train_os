'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  hasStartingLoad,
  nextStartingLoad,
  type StartingLoadFit,
  type StartingLoadTarget,
} from '@/lib/program/starting-load'
import { dropLoad } from '@/lib/program/drop-sets'
import { isPersonalRecord, type WorkingSet } from '@/lib/training/e1rm'
import { isOfflineCopy } from '@/lib/offline/copies'
import { volumeLoad } from '@/lib/training/volume'
import type { Equipment } from '@/lib/validation/domain'
import { setLogInputSchema, type SetLogInput } from '@/lib/validation/session'
import { dropSlotId, isDropSlot } from './drop-slots'
import { isExtraSlot } from './extra-lifts'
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
  /** The lift the numbers are for. Undefined on a row nobody has touched. */
  exerciseId?: string | undefined
  setNumber: number
  weight: string
  reps: string
  rir: string
  done: boolean
  isPersonalRecord: boolean
}

/** What logging needs to know about one lift, which changes when the slot is swapped. */
export interface LiftInput {
  exerciseId: string
  equipment: Equipment
  previous: { setNumber: number; weight: number; reps: number; rir: number }[]
  personalBest: WorkingSet | null
  /**
   * The prescription for today, where last session earned one. On a lift with no session yet,
   * where to start going by imported history.
   */
  suggestedWeight?: number | undefined
  suggestedReps?: number | undefined
  /** The slot's reps, or more where a stand-in is never trained as heavy as the plan asks. */
  repRangeLow: number
  repRangeHigh: number
}

/** A slot, described by its planned lift until `swapTo` says otherwise. */
export interface SlotInput extends StartingLoadTarget, LiftInput {
  slotId: string
  targetSets: number
  /** Lifts that can stand in for the planned one today. */
  alternatives: LiftInput[]
  /** Sets already on the server for this session, from this device or another one. */
  logged: {
    clientId: string
    exerciseId: string
    setNumber: number
    weight: number
    reps: number
    rir: number
  }[]
}

export interface SlotLog {
  slotId: string
  /** The lift picked on this phone. Undefined until one is, planned lift included. */
  exerciseId?: string | undefined
  /** Sets asked for here on top of the plan, or below zero when today was shortened. */
  extraSets?: number | undefined
  /** Today this is done by itself, although the plan has it in a superset. */
  isSplit?: boolean | undefined
  sets: LoggedSet[]
}

/** The slot as another lift does it. The sets and rest it asks for stay the slot's own. */
function swapTo<Slot extends SlotInput>(slot: Slot, exerciseId: string): Slot {
  const lift = slot.alternatives.find((entry) => entry.exerciseId === exerciseId)
  // A lift with no history has no suggestion, and must not inherit the planned lift's.
  return lift ? { ...slot, suggestedWeight: undefined, suggestedReps: undefined, ...lift } : slot
}

/**
 * The slot as it is being done today: as the lift picked here, else as the last set logged, which
 * is how a swap reaches a second device.
 */
export function slotToday<Slot extends SlotInput>(slot: Slot, log: SlotLog | undefined): Slot {
  const last = log?.sets.findLast((set) => set.done)
  return swapTo(slot, log?.exerciseId ?? last?.exerciseId ?? slot.exerciseId)
}

/** Whether a ticked set was done as another lift than the slot is on now. */
export function isOtherLift(slot: LiftInput, set: LoggedSet): boolean {
  return set.done && set.exerciseId !== undefined && set.exerciseId !== slot.exerciseId
}

/**
 * The row as the slot's lift today sees it. Numbers typed for another lift read as blank, because
 * one tap would log them against this one; they come back if the slot is swapped back.
 */
function rowToday(slot: LiftInput, set: LoggedSet): LoggedSet {
  if (set.done || !set.exerciseId || set.exerciseId === slot.exerciseId) return set
  return { ...set, exerciseId: undefined, weight: '', reps: '', rir: '' }
}

/** What last session logged for this row. A lift swapped to part way starts from its first set. */
export function previousSet(
  slot: SlotInput,
  sets: readonly LoggedSet[],
  index: number,
): SlotInput['previous'][number] | undefined {
  return slot.previous[index - sets.slice(0, index).filter((set) => isOtherLift(slot, set)).length]
}

/** Why a tick did not take, so the interface can say so instead of appearing broken. */
export type CompleteResult = { ok: true; set: WorkingSet } | { ok: false; reason: string }

type PerformedSet = Omit<SetLogInput, 'isWarmup' | 'completedAt'> & { isPersonalRecord: boolean }

export interface SuggestedSet {
  /** Undefined when only the lifter can say: the first set of a loaded lift with no history. */
  weight: number | undefined
  reps: number | undefined
  /**
   * How the set before suited a lift that is finding its weight: one with no history, or one that
   * was too heavy today. Null when there is nothing to say.
   */
  fit: StartingLoadFit | null
}

/** Whether this lift still has to find its weight. Once it has a history, that decides. */
export function isFindingLoad(slot: SlotInput): boolean {
  return slot.previous.length === 0 && hasStartingLoad(slot.equipment)
}

/**
 * The next set of a lift with a history, once a set of it today came in under the range. Null
 * before that, which leaves the plan's own numbers.
 *
 * It follows the set just done from then on, or the set after the lighter one would go straight
 * back to the weight that was too much. It only ever comes down: adding weight waits for a whole
 * session at one load.
 */
function afterMiss(slot: SlotInput, doneToday: readonly LoggedSet[]): SuggestedSet | null {
  const performed = doneToday.map(asWorkingSet)
  const last = performed.at(-1)
  if (!last || !hasStartingLoad(slot.equipment)) return null
  if (performed.every((set) => set.reps >= slot.repRangeLow)) return null

  const { weight, fit } = nextStartingLoad(last, slot)
  return fit === 'TOO_HEAVY'
    ? { weight, reps: slot.repRangeLow, fit }
    : { weight: last.weight, reps: Math.max(last.reps, slot.repRangeLow), fit: 'FITS' }
}

/**
 * The weight of the set just done, where the lifter changed it from the one on offer. The sets after
 * it stay there, or the same change would have to be made again on every one. Null when they took
 * what was offered, so a plan that changes weight between sets still does.
 */
function chosenWeight(slot: SlotInput, sets: readonly LoggedSet[], index: number): number | null {
  const at = sets.slice(0, index).findLastIndex((set) => set.done && !isOtherLift(slot, set))
  const done = sets[at]
  if (!done) return null
  const offered =
    slot.suggestedWeight ?? (previousSet(slot, sets, at) ?? slot.previous.at(-1))?.weight
  const weight = Number(done.weight)
  return weight === offered ? null : weight
}

const asWorkingSet = ({ weight, reps, rir }: LoggedSet): WorkingSet => ({
  weight: Number(weight),
  reps: Number(reps),
  rir: Number(rir),
})

/**
 * What an empty row stands for: what a missed set today says, else a weight the lifter chose over
 * the one offered, else today's prescription, else what was done last time, else what the set
 * before it says.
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
  const doneToday = sets.slice(0, index).filter((set) => set.done && !isOtherLift(slot, set))
  const last = previousSet(slot, sets, index) ?? slot.previous.at(-1)
  if (last) {
    return (
      afterMiss(slot, doneToday) ?? {
        weight: chosenWeight(slot, sets, index) ?? slot.suggestedWeight ?? last.weight,
        reps: slot.suggestedReps ?? last.reps,
        fit: null,
      }
    )
  }

  const before = doneToday.at(-1)
  if (!before) {
    return {
      weight: isFindingLoad(slot) ? slot.suggestedWeight : 0,
      reps: undefined,
      fit: null,
    }
  }

  const performed = asWorkingSet(before)
  const { weight, fit } = nextStartingLoad(performed, slot)
  return {
    weight,
    reps: fit === 'FITS' ? performed.reps : slot.repRangeLow,
    fit: isFindingLoad(slot) ? fit : null,
  }
}

/**
 * The weight for a drop: lighter than the drop before it, or than the last set. Null when that was
 * as light as this lift goes, and then there is no drop to do.
 */
export function suggestedDrop(
  slot: SlotInput,
  sets: readonly LoggedSet[],
  drops: readonly LoggedSet[],
  index: number,
): number | null {
  const before =
    drops.slice(0, index).findLast((set) => set.done) ??
    sets.findLast((set) => set.done && !isOtherLift(slot, set))
  return before ? dropLoad(Number(before.weight), slot) : null
}

/**
 * The drop that follows the set being done now, to have that weight in reach before it starts.
 * Null unless this is the last set and a drop comes after it.
 */
export function dropAhead(
  slot: SlotInput,
  sets: readonly LoggedSet[],
  drops: readonly LoggedSet[],
): number | null {
  const index = sets.findIndex((set) => !set.done)
  const set = sets[index]
  if (!set || index !== sets.length - 1) return null

  const drop = drops.find((entry) => !entry.done)
  if (!drop) return null
  const typed = Number(drop.weight)
  if (typed > 0) return typed
  const weight = Number(set.weight || suggestedSet(slot, sets, index).weight)
  return weight > 0 ? dropLoad(weight, slot) : null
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
    exerciseId: entry.exerciseId,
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
export function useSessionLog(
  sessionId: string,
  slots: readonly SlotInput[],
  /** False while lifts added on this phone are still being read. */
  ready = true,
) {
  const [stored, setLog] = useState<SlotLog[]>(() =>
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

  // A lift added here, or on another device and now listed by the server.
  const unheard = slots.filter((slot) => !stored.some((entry) => entry.slotId === slot.slotId))
  if (unheard.length > 0) {
    setLog([...stored, ...unheard.map((slot) => ({ slotId: slot.slotId, sets: buildSets(slot) }))])
  }

  const slotsById = useMemo(() => new Map(slots.map((slot) => [slot.slotId, slot])), [slots])
  const log = useMemo(
    () =>
      stored.flatMap((slotLog) => {
        const planned = slotsById.get(slotLog.slotId)
        // An added lift goes when its last set is undone on the device that added it.
        if (!planned) return []
        const slot = slotToday(planned, slotLog)
        return [{ ...slotLog, sets: slotLog.sets.map((set) => rowToday(slot, set)) }]
      }),
    [slotsById, stored],
  )

  /*
   * Runs when the screen opens, to restore what the last visit left behind including part-typed
   * numbers, and again whenever the server's rows are refreshed, to take in what another device
   * did. The second case works from the rows on screen, not the draft.
   *
   * Merging here rather than remounting the screen is what keeps the rest timer, the finish
   * sheet and the field being typed into alive when the other device logs a set.
   */
  useEffect(() => {
    if (!ready) return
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
            const extraSets = slotLog.extraSets ?? saved?.extraSets ?? 0
            const targetSets = slot.targetSets + extraSets
            return {
              slotId: slotLog.slotId,
              extraSets,
              isSplit: slotLog.isSplit ?? saved?.isSplit,
              // A pick made before the draft was read is the newer one.
              exerciseId: slotLog.exerciseId ?? saved?.exerciseId,
              sets: buildSets({ ...slot, targetSets, logged }, drafted).map((set) =>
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
  }, [ready, sessionId, slotsById])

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
        const planned = slotsById.get(slotId)
        const next = current.map((slotLog) => {
          if (slotLog.slotId !== slotId || !planned) return slotLog
          const slot = slotToday(planned, slotLog)
          return {
            ...slotLog,
            sets: slotLog.sets.map((set, position) => {
              if (position !== index) return set
              touched.current.add(set.clientId)
              const exerciseId = set.done ? set.exerciseId : slot.exerciseId
              return { ...rowToday(slot, set), exerciseId, ...patch }
            }),
          }
        })
        persistDraft(next)
        return next
      })
    },
    [persistDraft, slotsById],
  )

  /** Ticks a row and queues it. Both, or neither when the numbers would be turned down. */
  const record = useCallback(
    (
      slotId: string,
      index: number,
      { isPersonalRecord: beatsBest, ...numbers }: PerformedSet,
    ): CompleteResult => {
      const entry = setLogInputSchema.safeParse({
        ...numbers,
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

      const { exerciseId, weight, reps, rir } = entry.data
      update(slotId, index, {
        exerciseId,
        weight: String(weight),
        reps: String(reps),
        rir: String(rir),
        done: true,
        isPersonalRecord: beatsBest,
      })

      void enqueueSet(sessionId, entry.data).then(() => drain())

      return { ok: true, set: { weight, reps, rir } }
    },
    [drain, sessionId, update],
  )

  /**
   * Completes a set. An empty weight or reps falls back to the number suggested on screen,
   * because the common case in a gym is doing what it says and typing it again is friction with
   * no information in it. Reps left has no fallback: only the lifter knows it, and a guess reads
   * as strength gained or lost.
   */
  const completeSet = useCallback(
    (slotId: string, index: number, rir: number): CompleteResult => {
      const planned = slotsById.get(slotId)
      const slotLog = log.find((entry) => entry.slotId === slotId)
      const current = slotLog?.sets[index]
      if (!planned || !current) return { ok: false, reason: 'That set is no longer here.' }
      const slot = slotToday(planned, slotLog)

      const suggested = suggestedSet(slot, slotLog.sets, index)
      if (current.weight === '' && suggested.weight === undefined) {
        return {
          ok: false,
          reason: 'Weight first — this lift is new, so there is nothing to go on yet.',
        }
      }
      const weight = Number(current.weight || suggested.weight)
      const reps = Number(current.reps || suggested.reps || 0)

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
      return record(slotId, index, {
        ...performed,
        clientId: current.clientId,
        exerciseId: slot.exerciseId,
        programSlotId: isExtraSlot(slot.slotId) ? null : slot.slotId,
        setNumber: current.setNumber,
        isPersonalRecord: slot.personalBest
          ? isPersonalRecord(performed, slot.personalBest)
          : false,
      })
    },
    [log, record, slotsById],
  )

  /**
   * Completes a drop: the lift the slot is on now, lighter, until no good rep was left. That is
   * what a drop set is, so reps left is not asked.
   */
  const completeDrop = useCallback(
    (slotId: string, index: number, reps: number): CompleteResult => {
      const planned = slotsById.get(slotId)
      const main = log.find((entry) => entry.slotId === slotId)
      const drops = log.find((entry) => entry.slotId === dropSlotId(slotId))
      const current = drops?.sets[index]
      if (!planned || !main || !current) {
        return { ok: false, reason: 'That set is no longer here.' }
      }
      const slot = slotToday(planned, main)
      const suggested = suggestedDrop(slot, main.sets, drops.sets, index)
      if (current.weight === '' && suggested === null) {
        return { ok: false, reason: 'Weight first.' }
      }

      return record(drops.slotId, index, {
        clientId: current.clientId,
        exerciseId: slot.exerciseId,
        programSlotId: slotId,
        // After the sets it follows, which is where the history lists it.
        setNumber: main.sets.length + current.setNumber,
        weight: Number(current.weight || suggested),
        reps,
        rir: 0,
        isDropSet: true,
        isPersonalRecord: false,
      })
    },
    [log, record, slotsById],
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

  /**
   * Does the rest of a slot as another lift, for this session only.
   *
   * Nothing is sent: each set says which lift it was, so the swap reaches the server with the
   * first one ticked and the frozen plan never hears of it. Ticked sets keep the lift they were
   * done as.
   */
  const swapLift = useCallback(
    (slotId: string, exerciseId: string) => {
      setLog((current) => {
        const next = current.map((slotLog) =>
          slotLog.slotId === slotId ? { ...slotLog, exerciseId } : slotLog,
        )
        persistDraft(next)
        return next
      })
    },
    [persistDraft],
  )

  /**
   * Does the lifts of a superset one at a time today, or joins them again. Nothing is sent: it
   * changes the order and the rest, and not what is logged.
   */
  const splitSuperset = useCallback(
    (slotIds: readonly string[], isSplit: boolean) => {
      setLog((current) => {
        const next = current.map((slotLog) =>
          slotIds.includes(slotLog.slotId) ? { ...slotLog, isSplit } : slotLog,
        )
        persistDraft(next)
        return next
      })
    },
    [persistDraft],
  )

  /** One more set than the plan asks for, today only. */
  const addSet = useCallback(
    (slotId: string) => {
      setLog((current) => {
        const next = current.map((slotLog) => {
          const slot = slotsById.get(slotId)
          if (slotLog.slotId !== slotId || !slot) return slotLog
          const targetSets = slotLog.sets.length + 1
          return {
            ...slotLog,
            extraSets: targetSets - slot.targetSets,
            sets: buildSets({ ...slot, logged: [], targetSets }, slotLog.sets),
          }
        })
        persistDraft(next)
        return next
      })
    },
    [persistDraft, slotsById],
  )

  /**
   * Asks for a different number of sets, today only. What is ticked stays, whatever the number.
   *
   * Nothing is sent. The plan never hears of it, and a set left out is simply one not logged.
   */
  const resize = useCallback(
    (setsBySlot: ReadonlyMap<string, number>) => {
      setLog((current) => {
        const next = current.map((slotLog) => {
          const slot = slotsById.get(slotLog.slotId)
          const wanted = setsBySlot.get(slotLog.slotId)
          if (!slot || wanted === undefined) return slotLog
          const done = slotLog.sets.filter((set) => set.done)
          const targetSets = Math.max(wanted, done.length)
          const open = slotLog.sets.filter((set) => !set.done).slice(0, targetSets - done.length)
          const rows = slotLog.sets.filter((set) => set.done || open.includes(set))
          return {
            ...slotLog,
            extraSets: targetSets - slot.targetSets,
            sets: buildSets({ ...slot, logged: [], targetSets }, rows),
          }
        })
        persistDraft(next)
        return next
      })
    },
    [persistDraft, slotsById],
  )

  /** Call before asking the server for its rows again. */
  const prepareRefresh = useCallback(async () => {
    touched.current.clear()
    for (const entry of await readQueue(sessionId)) touched.current.add(entry.clientId)
  }, [sessionId])

  // A drop goes on top of the planned sets, so it is not one of them.
  const counted = log.filter((slotLog) => !isDropSlot(slotLog.slotId))
  const completed = counted.flatMap((slotLog) => slotLog.sets.filter((set) => set.done))
  const totalSets = counted.reduce((total, slotLog) => total + slotLog.sets.length, 0)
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
    completeDrop,
    undoSet,
    swapLift,
    splitSuperset,
    addSet,
    resize,
    drain,
    stats: { completed: completed.length, totalSets, volume },
  }
}
