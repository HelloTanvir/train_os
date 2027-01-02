import { compareSetStrength, type WorkingSet } from '@/lib/training/e1rm'

export interface LiftBefore {
  /** The best set of the last workout with this lift, easy weeks left out. */
  lastTime: WorkingSet | null
  /** The best set of any workout before, imported ones included. */
  best: WorkingSet | null
}

export interface BeatenLift {
  name: string
  set: WorkingSet
  was: WorkingSet
  /** Better than every set before it, and not only last time's. */
  isBest: boolean
}

/**
 * The lifts that went better than last time, each with the set that did it.
 *
 * The same weight for the same reps with more left is progress too, but it would read as `60 kg × 8,
 * was 60 kg × 8`, so a set only counts when its weight or its reps went up.
 */
export function beatenLifts(
  lifts: readonly { exerciseId: string; name: string; sets: readonly WorkingSet[] }[],
  before: ReadonlyMap<string, LiftBefore>,
): BeatenLift[] {
  return lifts.flatMap(({ exerciseId, name, sets }) => {
    const { lastTime = null, best = null } = before.get(exerciseId) ?? {}
    const was = lastTime ?? best
    if (!was) return []

    const [set] = sets
      .filter((entry) => entry.weight > was.weight || entry.reps > was.reps)
      .filter((entry) => compareSetStrength(entry, was) > 0)
      .sort((a, b) => compareSetStrength(b, a))
    return set ? [{ name, set, was, isBest: !best || compareSetStrength(set, best) > 0 }] : []
  })
}
