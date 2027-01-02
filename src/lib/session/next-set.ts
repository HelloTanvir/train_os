import { restForEffort } from '@/lib/training/rest'

/** What deciding the next set needs to know about one slot. */
export interface SlotProgress {
  slotId: string
  supersetGroup: string | null
  restSeconds: number
  sets: readonly { done: boolean }[]
}

const doneIn = (slot: SlotProgress) => slot.sets.filter((set) => set.done).length
const hasSetsLeft = (slot: SlotProgress) => slot.sets.some((set) => !set.done)

/** The slot and the ones it takes turns with, if any. In plan order. */
function groupOf<Slot extends SlotProgress>(slots: readonly Slot[], slot: Slot): Slot[] {
  return slot.supersetGroup === null
    ? [slot]
    : slots.filter((entry) => entry.supersetGroup === slot.supersetGroup)
}

/**
 * The slot to do next, after a set of `afterId` or at the start of a session. Null when every set
 * is done.
 *
 * A superset takes turns, one set of each: whichever lift has the fewest done is next. Otherwise a lift is finished before the next one starts, and
 * a lift that was passed over, because the rack was busy, comes back at the end.
 */
export function nextSlot<Slot extends SlotProgress>(
  slots: readonly Slot[],
  afterId?: string,
): Slot | null {
  const from = Math.max(
    slots.findIndex((slot) => slot.slotId === afterId),
    0,
  )
  const inTurn = [...slots.slice(from), ...slots.slice(0, from)]

  for (const slot of inTurn) {
    const left = groupOf(slots, slot).filter(hasSetsLeft)
    const fewest = Math.min(...left.map(doneIn))
    const next = left.find((entry) => doneIn(entry) === fewest)
    if (next) return next
  }
  return null
}

/** What the length of a rest depends on, beyond whose turn it is. */
export interface RestedSlot extends SlotProgress {
  repRangeLow: number
  sets: readonly { done: boolean; reps: string; rir: string }[]
  drops: readonly { done: boolean }[]
}

export interface RestLength {
  seconds: number
  /** Why it is not the planned rest, such as `Longer rest: 0 reps left`. */
  reason?: string | undefined
}

/**
 * How long to rest after a set, given the slot that comes next: the short change-over inside
 * a round of a superset, and the full rest once every lift in it has had its set. A full rest goes
 * by how hard the sets before it were, and a round waits for the lift that needs longest.
 */
export function restAfter(
  slots: readonly RestedSlot[],
  done: RestedSlot,
  next: RestedSlot,
  changeOverSeconds: number,
): RestLength {
  const group = groupOf(slots, done)
  const midRound = group.includes(next) && next !== done && doneIn(next) < doneIn(done)
  if (midRound) return { seconds: changeOverSeconds }

  return group
    .map((slot) =>
      // In an uneven superset, a lift that sat this round out keeps its planned rest.
      doneIn(slot) === doneIn(done) ? restFor(slot) : { seconds: slot.restSeconds },
    )
    .reduce((longest, rest) => (rest.seconds > longest.seconds ? rest : longest))
}

/** The rest a lift needs after its latest set. Missing the reps or ending on a drop is going to failure. */
function restFor({ restSeconds, repRangeLow, sets, drops }: RestedSlot): RestLength {
  const last = sets.findLast((set) => set.done)
  if (!last) return { seconds: restSeconds }

  const dropped = drops.some((set) => set.done)
  const missed = Number(last.reps) < repRangeLow
  const repsLeft = dropped || missed ? 0 : Number(last.rir)
  const seconds = restForEffort(restSeconds, repsLeft)
  if (seconds === restSeconds) return { seconds }

  const why = dropped
    ? 'drop set'
    : missed
      ? `under ${repRangeLow} reps`
      : `${repsLeft} ${repsLeft === 1 ? 'rep' : 'reps'} left`
  return { seconds, reason: `${seconds > restSeconds ? 'Longer' : 'Shorter'} rest: ${why}` }
}
