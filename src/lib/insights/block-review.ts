import type { Constraints } from '@/lib/program/constraints'
import { effectiveDay, effectiveSetCount } from '@/lib/program/effective'
import { EXPERIENCE_LABEL } from '@/lib/program/experience'
import { PLANS } from '@/lib/program/plans'
import { isDeloadWeek, setsForWeek, type PerformedSet } from '@/lib/program/progression'
import type { DayOccurrence } from '@/lib/program/schedule'
import { compareSetStrength } from '@/lib/training/e1rm'
import type { BudgetedMuscle, SlotRole } from '@/lib/validation/domain'

export interface ReviewSlot {
  id: string
  order: number
  role: SlotRole
  targetSets: number
  exercise: { id: string; name: string; primaryMuscle: string; movementPattern: string | null }
}

export interface ReviewDay {
  dayIndex: number
  name: string
  slots: ReviewSlot[]
}

/** One frozen program in a block's lineage. The first is the plan; each later one is a change. */
export interface ReviewVersion {
  id: string
  createdAt: Date
  /** The earliest week still on offer. Past 1 only when the user jumped to the deload. */
  currentWeek: number
  /** What the engine said when it froze this version. */
  note: string | null
  days: ReviewDay[]
}

export interface ReviewSet extends PerformedSet {
  exerciseId: string
  exerciseName: string
  programSlotId: string | null
}

export interface ReviewSession extends DayOccurrence {
  versionId: string
  startedAt: Date
  sets: ReviewSet[]
}

export interface ReviewAdjustment extends DayOccurrence {
  muscle: BudgetedMuscle
  setDelta: number
  reason: string
}

export interface BlockReviewInput {
  weeks: number
  /** False once another block has replaced this one, so nothing in it is still to come. */
  isActive: boolean
  /** Oldest first, and never empty. */
  versions: readonly ReviewVersion[]
  /** Finished sessions, oldest first. */
  sessions: readonly ReviewSession[]
  skipped: readonly DayOccurrence[]
  /** Oldest first, so the newest wins where a muscle has two for one day. */
  adjustments: readonly ReviewAdjustment[]
}

export interface LiftReview {
  exerciseId: string
  name: string
  sessions: number
  /** Null when the lift was planned and never trained. */
  first: PerformedSet | null
  last: PerformedSet | null
  /** Whether the block still has it, or a change took it out. */
  isInPlan: boolean
}

export type BlockChange =
  | {
      kind: 'LIFTS'
      week: number
      reason: string | null
      swaps: { dayName: string; from: string; to: string }[]
      /** Lifts that came out with nothing in their place. */
      removed: { dayName: string; name: string }[]
    }
  | {
      kind: 'SETS'
      week: number
      dayName: string
      /** Sets added, or cut when negative. */
      change: number
      muscles: BudgetedMuscle[]
      reason: string
    }
  /** Lifts done in place of the planned ones for one session, with the plan left alone. */
  | {
      kind: 'ONE_DAY_SWAP'
      week: number
      dayName: string
      swaps: { from: string; to: string }[]
    }
  | { kind: 'DROPPED'; week: number; dayNames: string[] }
  | { kind: 'EARLY_DELOAD'; week: number; missed: number }

export interface BlockReview {
  sessions: {
    planned: number
    done: number
    dropped: number
    /** Neither trained nor dropped, and no longer on offer. */
    missed: number
    /** Still to come. Zero unless the block is the active one. */
    left: number
  }
  /** Over finished sessions only, so an untrained day is counted once, as a session. */
  sets: { asked: number; done: number }
  lifts: LiftReview[]
  /** By week, in the order things happened within one. */
  changes: BlockChange[]
}

/**
 * What a block planned, what was done, and what changed on the way.
 *
 * Worked out from the frozen programs and the log every time rather than saved when the block
 * ends: a saved copy would go stale the moment a set logged offline arrived late.
 *
 * It reports and does not judge. One person's block cannot show that a swap or an extra set
 * caused anything, so nothing here says that it did.
 */
export function reviewBlock(input: BlockReviewInput): BlockReview {
  const { versions, weeks, isActive } = input
  const latest = versions.at(-1)
  if (!latest) throw new Error('A block has at least one program.')

  const trained = new Map(input.sessions.map((session) => [keyOf(session), session]))
  // A day can be dropped and then trained from a page left open. The training is what happened.
  const dropped = uniqueOccurrences(input.skipped).filter((entry) => !trained.has(keyOf(entry)))
  const droppedKeys = new Set(dropped.map(keyOf))

  const untouched = latest.days
    .flatMap(({ dayIndex }) =>
      Array.from({ length: weeks }, (_, index) => ({ dayIndex, weekIndex: index + 1 })),
    )
    .filter((entry) => !trained.has(keyOf(entry)) && !droppedKeys.has(keyOf(entry)))
  const left = isActive
    ? untouched.filter(({ weekIndex }) => weekIndex >= latest.currentWeek).length
    : 0

  const sets = { asked: 0, done: 0 }
  for (const session of trained.values()) {
    const day = dayOf(versionOf(versions, session), session.dayIndex)
    if (day) sets.asked += effectiveSetCount(prescribed(day, session, input.adjustments))
    sets.done += session.sets.length
  }

  return {
    sessions: {
      planned: latest.days.length * weeks,
      done: trained.size,
      dropped: dropped.length,
      missed: untouched.length - left,
      left,
    },
    sets,
    lifts: reviewLifts(input, latest),
    changes: [
      ...liftChanges(input),
      ...setChanges(input, latest, trained, droppedKeys),
      ...oneDaySwaps(input),
      ...droppedDays(dropped, latest),
      ...earlyDeload(input, latest, untouched),
    ].sort((a, b) => a.week - b.week),
  }
}

/** Every lift that was a main lift at any point, in plan order. */
function reviewLifts({ versions, sessions }: BlockReviewInput, latest: ReviewVersion) {
  const anchors = new Map(
    versions
      .flatMap((version) => version.days)
      .flatMap((day) => day.slots)
      .filter((slot) => slot.role === 'ANCHOR')
      .map((slot) => [slot.exercise.id, slot.exercise.name]),
  )
  const planned = liftIds(latest.days)

  return [...anchors].map(([exerciseId, name]): LiftReview => {
    const trained = sessions
      .map((session) => ({
        isDeload: isDeloadWeek(session.weekIndex),
        best: bestSet(session.sets.filter((set) => set.exerciseId === exerciseId)),
      }))
      .flatMap(({ isDeload, best }) => (best ? [{ isDeload, best }] : []))
    // A deload is light on purpose, so ending on one would read as strength lost.
    const working = trained.filter(({ isDeload }) => !isDeload)
    const compared = working.length > 0 ? working : trained

    return {
      exerciseId,
      name,
      sessions: trained.length,
      first: compared[0]?.best ?? null,
      last: compared.at(-1)?.best ?? null,
      isInPlan: planned.has(exerciseId),
    }
  })
}

function bestSet(sets: readonly PerformedSet[]): PerformedSet | null {
  return sets.reduce<PerformedSet | null>(
    (best, set) => (best && compareSetStrength(best, set) >= 0 ? best : set),
    null,
  )
}

/** What each version changed from the one before it. */
function liftChanges({ versions, sessions }: BlockReviewInput): BlockChange[] {
  return versions.slice(1).flatMap((version, index) => {
    const before = versions[index]
    if (!before) return []
    // Started, not ended: the database stamps both, so a wrong server clock cannot reorder them.
    const lastTrained = sessions.filter(({ startedAt }) => startedAt <= version.createdAt).at(-1)

    const days = version.days.map((day) => ({
      dayName: day.name,
      ...compareLifts(dayOf(before, day.dayIndex)?.slots ?? [], day.slots),
    }))
    const swaps = days.flatMap(({ dayName, swaps }) => swaps.map((swap) => ({ dayName, ...swap })))
    const removed = days.flatMap(({ dayName, removed }) =>
      removed.map((name) => ({ dayName, name })),
    )
    if (swaps.length === 0 && removed.length === 0) return []

    return [
      {
        kind: 'LIFTS' as const,
        week: lastTrained?.weekIndex ?? 1,
        reason: version.note,
        swaps,
        removed,
      },
    ]
  })
}

/**
 * Pairs what left a day with what arrived, by role and movement pattern: every swap Ledger makes
 * keeps both. Not by position, because a slot cut for time renumbers the ones after it.
 */
function compareLifts(before: readonly ReviewSlot[], after: readonly ReviewSlot[]) {
  const arrived = after.filter((slot) => !hasLift(before, slot.exercise.id))
  const swaps: { from: string; to: string }[] = []
  const removed: string[] = []

  for (const slot of before) {
    if (hasLift(after, slot.exercise.id)) continue
    const match = arrived.findIndex(
      (entry) =>
        entry.role === slot.role &&
        entry.exercise.movementPattern === slot.exercise.movementPattern,
    )
    const [replacement] = match === -1 ? [] : arrived.splice(match, 1)
    if (replacement) swaps.push({ from: slot.exercise.name, to: replacement.exercise.name })
    else removed.push(slot.exercise.name)
  }

  return { swaps, removed }
}

/**
 * The sets feedback really added or cut, which is not always what it asked for: main lifts never
 * change, a day has a ceiling, and the deload halves what is left.
 */
function setChanges(
  { versions, adjustments, isActive }: BlockReviewInput,
  latest: ReviewVersion,
  trained: ReadonlyMap<string, ReviewSession>,
  droppedKeys: ReadonlySet<string>,
): BlockChange[] {
  return uniqueOccurrences(adjustments).flatMap((occurrence) => {
    const session = trained.get(keyOf(occurrence))
    const isComing = isActive && occurrence.weekIndex >= latest.currentWeek
    if (!session && (droppedKeys.has(keyOf(occurrence)) || !isComing)) return []

    const day = dayOf(session ? versionOf(versions, session) : latest, occurrence.dayIndex)
    if (!day) return []

    const byMuscle = new Map<string, number>()
    for (const slot of prescribed(day, occurrence, adjustments).slots) {
      const change = slot.effectiveSets - setsForWeek(slot.plannedSets, occurrence.weekIndex)
      const muscle = slot.exercise.primaryMuscle
      byMuscle.set(muscle, (byMuscle.get(muscle) ?? 0) + change)
    }

    // One session's feedback gives every muscle the same answer, so muscles that ended up with
    // the same change are one thing that happened.
    const grouped = new Map<string, Extract<BlockChange, { kind: 'SETS' }>>()
    for (const { muscle, reason } of adjustmentsFor(occurrence, adjustments).values()) {
      const change = byMuscle.get(muscle) ?? 0
      if (change === 0) continue
      const key = `${change}:${reason}`
      const group = grouped.get(key)
      if (group) group.muscles.push(muscle)
      else {
        grouped.set(key, {
          kind: 'SETS',
          week: occurrence.weekIndex,
          dayName: day.name,
          change,
          muscles: [muscle],
          reason,
        })
      }
    }
    return [...grouped.values()]
  })
}

/** A set whose lift is not its slot's was done in that lift's place. */
function oneDaySwaps({ versions, sessions }: BlockReviewInput): BlockChange[] {
  return sessions.flatMap((session) => {
    const day = dayOf(versionOf(versions, session), session.dayIndex)
    if (!day) return []

    const swaps = day.slots.flatMap((slot) => {
      const standIns = session.sets
        .filter((set) => set.programSlotId === slot.id && set.exerciseId !== slot.exercise.id)
        .map((set) => set.exerciseName)
      return [...new Set(standIns)].map((to) => ({ from: slot.exercise.name, to }))
    })
    if (swaps.length === 0) return []
    return [{ kind: 'ONE_DAY_SWAP', week: session.weekIndex, dayName: day.name, swaps }]
  })
}

function droppedDays(dropped: readonly DayOccurrence[], latest: ReviewVersion): BlockChange[] {
  const byWeek = new Map<number, string[]>()
  for (const { dayIndex, weekIndex } of dropped) {
    const name = dayOf(latest, dayIndex)?.name
    if (name) byWeek.set(weekIndex, [...(byWeek.get(weekIndex) ?? []), name])
  }
  return [...byWeek].map(([week, dayNames]) => ({ kind: 'DROPPED', week, dayNames }))
}

/** `currentWeek` moves past a week only when the user jumps to the deload. */
function earlyDeload(
  { sessions }: BlockReviewInput,
  latest: ReviewVersion,
  untouched: readonly DayOccurrence[],
): BlockChange[] {
  const missed = untouched.filter(({ weekIndex }) => weekIndex < latest.currentWeek).length
  if (missed === 0) return []
  const before = sessions.filter(({ weekIndex }) => weekIndex < latest.currentWeek)
  return [
    {
      kind: 'EARLY_DELOAD',
      week: Math.max(1, ...before.map(({ weekIndex }) => weekIndex)),
      missed,
    },
  ]
}

export interface NextBlockComparison {
  kept: string[]
  /** Main lifts of the old block that the new one does not anchor. */
  dropped: string[]
  added: string[]
  accessories: { total: number; repeated: number }
  /** Lifts named as painful in the old block that the new one leaves out altogether. */
  leftOut: string[]
  /** Null when either block's settings can no longer be read. */
  settings: string[] | null
}

/** How the block that came next differs from how this one ended. */
export function compareBlocks(
  previous: { days: readonly ReviewDay[]; constraints: Constraints | null },
  next: { days: readonly ReviewDay[]; constraints: Constraints | null },
  painfulLifts: readonly { id: string; name: string }[],
): NextBlockComparison {
  const before = liftsByRole(previous.days)
  const after = liftsByRole(next.days)
  const oldLifts = liftIds(previous.days)
  const newLifts = liftIds(next.days)

  const names = (lifts: ReadonlyMap<string, string>, keep: (id: string) => boolean) =>
    [...lifts].filter(([id]) => keep(id)).map(([, name]) => name)

  return {
    kept: names(after.anchors, (id) => before.anchors.has(id)),
    dropped: names(before.anchors, (id) => !after.anchors.has(id)),
    added: names(after.anchors, (id) => !before.anchors.has(id)),
    accessories: {
      total: after.accessories.size,
      repeated: names(after.accessories, (id) => oldLifts.has(id)).length,
    },
    leftOut: painfulLifts.filter(({ id }) => !newLifts.has(id)).map(({ name }) => name),
    settings:
      previous.constraints && next.constraints
        ? settingChanges(previous.constraints, next.constraints)
        : null,
  }
}

function settingChanges(before: Constraints, after: Constraints): string[] {
  const changes: string[] = []
  const lost = <T>(from: readonly T[], to: readonly T[]) => from.filter((v) => !to.includes(v))
  const list = (values: readonly string[]) =>
    values.map((value) => value.toLowerCase().replaceAll('_', ' ')).join(', ')

  if (before.plan !== after.plan) {
    changes.push(`Plan: ${PLANS[before.plan].name} to ${PLANS[after.plan].name}.`)
  }
  if (before.daysPerWeek !== after.daysPerWeek) {
    changes.push(`Days a week: ${before.daysPerWeek} to ${after.daysPerWeek}.`)
  }
  if (before.experience !== after.experience) {
    const [from, to] = [EXPERIENCE_LABEL[before.experience], EXPERIENCE_LABEL[after.experience]]
    changes.push(`Training experience: “${from}” is now “${to}”.`)
  }
  if (before.sessionMinutes !== after.sessionMinutes) {
    changes.push(`Minutes a session: ${before.sessionMinutes} to ${after.sessionMinutes}.`)
  }
  if (before.supersets !== after.supersets) {
    changes.push(`Supersets: turned ${after.supersets ? 'on' : 'off'}.`)
  }
  if (before.trisets !== after.trisets) {
    changes.push(`Trisets: turned ${after.trisets ? 'on' : 'off'}.`)
  }
  if (before.dropSets !== after.dropSets) {
    changes.push(`Drop sets: turned ${after.dropSets ? 'on' : 'off'}.`)
  }

  const gained = lost(after.availableEquipment, before.availableEquipment)
  const gone = lost(before.availableEquipment, after.availableEquipment)
  if (gained.length > 0) changes.push(`Equipment added: ${list(gained)}.`)
  if (gone.length > 0) changes.push(`Equipment removed: ${list(gone)}.`)

  const { priorityMuscles: old } = before
  const { priorityMuscles: now } = after
  if (lost(old, now).length > 0 || lost(now, old).length > 0) {
    changes.push(`Priority muscles: ${list(old) || 'none'} to ${list(now) || 'none'}.`)
  }
  return changes
}

function liftsByRole(days: readonly ReviewDay[]) {
  const slots = days.flatMap((day) => day.slots)
  const lifts = (wanted: readonly ReviewSlot[]) =>
    new Map(wanted.map(({ exercise }) => [exercise.id, exercise.name]))
  return {
    anchors: lifts(slots.filter((slot) => slot.role === 'ANCHOR')),
    accessories: lifts(slots.filter((slot) => slot.role !== 'ANCHOR')),
  }
}

function liftIds(days: readonly ReviewDay[]): Set<string> {
  return new Set(days.flatMap((day) => day.slots.map((slot) => slot.exercise.id)))
}

function hasLift(slots: readonly ReviewSlot[], id: string): boolean {
  return slots.some((slot) => slot.exercise.id === id)
}

function prescribed(
  day: ReviewDay,
  occurrence: DayOccurrence,
  adjustments: readonly ReviewAdjustment[],
) {
  const deltas = [...adjustmentsFor(occurrence, adjustments)].map(
    ([muscle, { setDelta }]) => [muscle, setDelta] as const,
  )
  return effectiveDay(day, occurrence.weekIndex, new Map(deltas))
}

function adjustmentsFor(occurrence: DayOccurrence, adjustments: readonly ReviewAdjustment[]) {
  return new Map(
    adjustments
      .filter((entry) => keyOf(entry) === keyOf(occurrence))
      .map((entry) => [entry.muscle, entry]),
  )
}

function versionOf(versions: readonly ReviewVersion[], session: ReviewSession) {
  return versions.find((version) => version.id === session.versionId)
}

function dayOf(version: ReviewVersion | undefined, dayIndex: number) {
  return version?.days.find((day) => day.dayIndex === dayIndex)
}

function keyOf({ dayIndex, weekIndex }: DayOccurrence): string {
  return `${dayIndex}:${weekIndex}`
}

function uniqueOccurrences<T extends DayOccurrence>(occurrences: readonly T[]): T[] {
  return [...new Map(occurrences.map((entry) => [keyOf(entry), entry])).values()]
}
