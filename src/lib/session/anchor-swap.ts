import 'server-only'
import type { StoredProgram } from '@/lib/db/programs'
import { saveProgram } from '@/lib/db/programs-write'
import type { CatalogueExercise } from '@/lib/program/catalogue'
import type { Split } from '@/lib/validation/domain'

/**
 * Replaces one day's anchors with gentler variants, because a joint hurts.
 *
 * A new frozen program is written rather than the current one edited, for the same reason
 * every other change to a block writes one: sessions already logged must keep pointing at
 * the plan they were performed under. The week count carries over, so this is a change of
 * exercise and not a restart.
 *
 * If nothing gentler exists for a slot, that slot keeps its lift. Swapping for the sake of
 * swapping would be worse than leaving it, and the user still has the manual route.
 */
export async function swapDayAnchors(input: {
  userId: string
  program: StoredProgram
  /** Position, not id: the session may have been opened under an earlier program of this block. */
  dayIndex: number
  catalogue: readonly CatalogueExercise[]
  findVariant: (
    current: CatalogueExercise,
    catalogue: readonly CatalogueExercise[],
    availableEquipment: ReadonlySet<CatalogueExercise['equipment']>,
  ) => CatalogueExercise | null
}): Promise<boolean> {
  const { program, catalogue } = input
  const equipment = new Set(program.constraints.availableEquipment)

  let swapped = 0

  const days = program.days.map((day) => ({
    dayIndex: day.dayIndex,
    name: day.name,
    slots: day.slots.map((slot) => {
      const shouldSwap = day.dayIndex === input.dayIndex && slot.role === 'ANCHOR'
      const replacement = shouldSwap ? input.findVariant(slot.exercise, catalogue, equipment) : null

      if (replacement) swapped += 1

      return {
        exerciseId: replacement?.id ?? slot.exercise.id,
        order: slot.order,
        role: slot.role,
        targetSets: slot.targetSets,
        repRangeLow: slot.repRangeLow,
        repRangeHigh: slot.repRangeHigh,
        restSeconds: slot.restSeconds,
        supersetGroup: slot.supersetGroup,
      }
    }),
  }))

  if (swapped === 0) return false

  const report = program.report
  await saveProgram(input.userId, {
    split: program.split as Split,
    splitName: report?.splitName ?? program.name,
    weeks: program.weeks,
    // The block continues where it was. This is a change of exercise, not a restart, so the
    // week carries over and the lineage carries with it — otherwise the new day ids would
    // orphan every session already logged this week and the app would offer them again.
    startAtWeek: program.currentWeek,
    rootProgramId: program.rootProgramId,
    constraints: program.constraints,
    report: {
      splitName: report?.splitName ?? program.name,
      splitRationale: report?.splitRationale ?? '',
      estimatedMinutesPerDay: report?.estimatedMinutesPerDay ?? [],
      // Volume is deliberately unchanged, so the ledger carries over untouched.
      ledger: report?.ledger ?? { rows: [], shortfalls: [] },
      notes: [
        {
          kind: 'REDISTRIBUTED',
          text: `You reported joint pain, so ${swapped === 1 ? 'the anchor lift on that day was' : `${swapped} anchor lifts on that day were`} swapped for a lower-fatigue variant. Volume is unchanged.`,
        },
        ...(report?.notes ?? []),
      ],
      uncovered: report?.uncovered ?? [],
      trimmed: report?.trimmed ?? [],
    },
    days,
  })

  return true
}
