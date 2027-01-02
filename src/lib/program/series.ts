/** A lift in its series. The mark is its place in the workout: A for one by itself, B1 in a group. */
export interface SeriesLift<Slot> {
  slot: Slot
  mark: string
}

/** Lifts done together, in turn, or one lift by itself. */
export interface Series<Slot> {
  /** What doing them together is called. Null for a lift by itself. */
  name: 'Superset' | 'Triset' | null
  lifts: SeriesLift<Slot>[]
}

/**
 * A day's lifts as they are done: neighbours in the same superset group become one series.
 *
 * Give it the lifts that are shown. A group with only one lift left, as on a shortened day, is then
 * a lift by itself.
 */
export function groupSeries<Slot extends { supersetGroup: string | null }>(
  slots: readonly Slot[],
): Series<Slot>[] {
  const groups: Slot[][] = []
  for (const slot of slots) {
    const current = groups.at(-1)
    if (current && slot.supersetGroup !== null && current[0]?.supersetGroup === slot.supersetGroup)
      current.push(slot)
    else groups.push([slot])
  }

  return groups.map((group, index) => {
    const letter = String.fromCharCode('A'.charCodeAt(0) + index)
    return {
      name: group.length === 1 ? null : group.length === 2 ? 'Superset' : 'Triset',
      lifts: group.map((slot, at) => ({
        slot,
        mark: group.length === 1 ? letter : `${letter}${at + 1}`,
      })),
    }
  })
}
