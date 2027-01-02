import { nearestLoad, stepLoad, type LoadSource } from '@/lib/training/load'
import type { Equipment, Experience, SlotRole } from '@/lib/validation/domain'
import type { ComposedDay, ComposedSlot } from './compose'
import type { Constraints } from './constraints'
import { focusMuscles } from './plans'
import { DROP_SET_SECONDS, estimateSessionSeconds } from './time'

/** More than this in one workout is a lot of training to failure. A product choice. */
const MAX_DROP_SETS_PER_DAY = 2

/** One drop is planned, and the user can add another. */
export const MAX_DROPS = 2

/** How much lighter a drop is. Studies mostly took off 20 to 25%. */
const DROP_FRACTION = 0.25

/**
 * The weeks that have them: once sets are close to failure, and never in the easy week. Week 3 asks
 * for the same effort as week 2, so this is what makes it harder. A product choice.
 */
const DROP_SET_WEEKS: readonly number[] = [3, 4, 5]

export const hasDropSetsIn = (weekIndex: number): boolean => DROP_SET_WEEKS.includes(weekIndex)

export const canChooseDropSets = (experience: Experience): boolean => experience !== 'BEGINNER'

/** Quick to make lighter, and safe to fail on. */
const DROPPABLE: readonly Equipment[] = ['DUMBBELL', 'CABLE', 'MACHINE']

export const isDroppable = (equipment: Equipment): boolean => DROPPABLE.includes(equipment)

function canEndWithDrop(slot: { role: SlotRole; exercise: { equipment: Equipment } }): boolean {
  return slot.role === 'ISOLATION' && isDroppable(slot.exercise.equipment)
}

/**
 * Chooses which smaller lifts end with a drop set, in place, where the workout has time for it.
 *
 * It goes on top of the normal sets and never replaces one, so progression still compares like with
 * like. Muscles the user wants to bring up come first, then the plan's own order.
 */
export function placeDropSets(
  days: readonly ComposedDay[],
  {
    dropSets,
    experience,
    plan,
    priorityMuscles,
    sessionMinutes,
  }: Pick<Constraints, 'dropSets' | 'experience' | 'plan' | 'priorityMuscles' | 'sessionMinutes'>,
): void {
  for (const slot of days.flatMap((day) => day.slots)) slot.hasDropSet = false
  if (!dropSets || !canChooseDropSets(experience)) return

  const focus = focusMuscles({ plan, priorityMuscles })
  const isPriority = (slot: ComposedSlot) =>
    focus.some((muscle) => muscle === slot.exercise.primaryMuscle)

  for (const day of days) {
    const spare = sessionMinutes * 60 - estimateSessionSeconds(day.slots)
    const count = Math.min(MAX_DROP_SETS_PER_DAY, Math.floor(spare / DROP_SET_SECONDS))
    const chosen = day.slots
      .filter(canEndWithDrop)
      .sort((a, b) => Number(isPriority(b)) - Number(isPriority(a)) || a.order - b.order)
      .slice(0, Math.max(count, 0))
    for (const slot of chosen) slot.hasDropSet = true
  }
}

/** The weight to go on with after this one, or null when there is nothing lighter. */
export function dropLoad(weight: number, source: LoadSource): number | null {
  const nearest = nearestLoad(weight * (1 - DROP_FRACTION), source)
  const lighter = nearest < weight ? nearest : stepLoad(weight, -1, source)
  return lighter > 0 && lighter < weight ? lighter : null
}
