import 'server-only'
import { weeklyTargets } from '@/lib/program/budget'
import { focusMuscles } from '@/lib/program/plans'
import { targetsAfterCuts } from '@/lib/program/carry'
import type { CatalogueExercise } from '@/lib/program/catalogue'
import type { ComposedDay } from '@/lib/program/compose'
import { shortfallNotes } from '@/lib/program/generate'
import { buildVolumeLedger } from '@/lib/program/ledger'
import { estimateSessionMinutes } from '@/lib/program/time'
import type { Split } from '@/lib/validation/domain'
import { getMuscleBudgets, type StoredProgram } from './programs'
import { daysToPayload, saveProgram } from './programs-write'

/**
 * Continues a block with other lifts in it.
 *
 * A new frozen program rather than an edit, because sessions already logged must keep pointing at
 * the plan they were performed under. The week and the lineage carry over: without them the new day
 * ids would orphan every session already logged this week and the app would offer them again.
 */
export async function saveChangedLifts(
  userId: string,
  program: StoredProgram,
  {
    days,
    catalogue,
    note,
    swappedOut,
  }: {
    days: ComposedDay[]
    catalogue: readonly CatalogueExercise[]
    note: string
    /** Lifts the user chose to replace, so they are not taken for ones that hurt. */
    swappedOut?: string[]
  },
): Promise<void> {
  const { constraints, report } = program
  const uncovered = report?.uncovered ?? []
  const trimmed = report?.trimmed ?? []
  const carried = report?.carried ?? {}
  // The target muscles are the same, but what the new lifts train on the side may not be.
  const ledger = buildVolumeLedger({
    days,
    targets: targetsAfterCuts(
      weeklyTargets(await getMuscleBudgets(), focusMuscles(constraints), constraints.experience),
      carried,
    ),
    uncovered,
    trimmed,
    catalogue,
    availableEquipment: new Set(constraints.availableEquipment),
    plan: constraints.plan,
    daysPerWeek: constraints.daysPerWeek,
    sessionMinutes: constraints.sessionMinutes,
  })
  const shortfalls = shortfallNotes(ledger)
  const earlierNotes = (report?.notes ?? []).filter(
    ({ kind }) => kind !== 'SHORTFALL' && (kind !== 'ALL_CLEAR' || shortfalls.length === 0),
  )

  await saveProgram(userId, {
    split: program.split as Split,
    splitName: report?.splitName ?? program.name,
    weeks: program.weeks,
    startAtWeek: program.currentWeek,
    rootProgramId: program.rootProgramId,
    constraints,
    report: {
      splitName: report?.splitName ?? program.name,
      splitRationale: report?.splitRationale ?? '',
      estimatedMinutesPerDay: days.map((day) => estimateSessionMinutes(day.slots)),
      ledger,
      notes: [{ kind: 'REDISTRIBUTED', text: note }, ...earlierNotes, ...shortfalls],
      uncovered,
      trimmed,
      carried,
      ...(swappedOut && { swappedOut }),
    },
    days: daysToPayload(days),
  })
}
