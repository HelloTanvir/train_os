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

/**
 * How long to rest after a set, given the slot that comes next: the short change-over inside
 * a round of a superset, and the full rest once every lift in it has had its set.
 */
export function restAfter(
  slots: readonly SlotProgress[],
  done: SlotProgress,
  next: SlotProgress,
  changeOverSeconds: number,
): number {
  const group = groupOf(slots, done)
  const midRound = group.includes(next) && next !== done && doneIn(next) < doneIn(done)
  return midRound ? changeOverSeconds : Math.max(...group.map((slot) => slot.restSeconds))
}
