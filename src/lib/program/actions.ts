'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { requireUser } from '@/lib/auth/guards'
import { getBlockToReplace } from '@/lib/db/carried-sets'
import {
  clearPainfulLift,
  getActiveProgram,
  getMuscleBudgets,
  getPreviousBlock,
  getProgrammableCatalogue,
  type StoredProgram,
} from '@/lib/db/programs'
import {
  daysToPayload,
  saveProgram,
  setCurrentWeek,
  setTrainingDays,
  type ProgramPayload,
} from '@/lib/db/programs-write'
import { getAvoidedIds } from '@/lib/db/lift-preferences'
import { getProgramProgress } from '@/lib/db/sessions'
import type { Split } from '@/lib/validation/domain'
import type { ProgramReport } from '@/lib/validation/program-report'
import { trainingDaysSchema } from '@/lib/validation/training-days'
import { carriedKey, targetsAfterCuts } from './carry'
import { constraintsSchema, type Constraints } from './constraints'
import { generateProgram, painNotes, type GeneratedProgram } from './generate'
import { buildVolumeLedger } from './ledger'
import { weeklyTargets } from './budget'
import { estimateSessionMinutes } from './time'
import { countRotated, swapAccessories } from './rotate'
import { scheduleFor, trainingWeek } from './schedule'

export interface ActionResult {
  error: string | null
}

const OK: ActionResult = { error: null }

function reportFrom(generated: GeneratedProgram): ProgramReport {
  return {
    splitName: generated.splitName,
    splitRationale: generated.splitRationale,
    estimatedMinutesPerDay: generated.estimatedMinutesPerDay,
    ledger: generated.ledger,
    notes: generated.notes,
    uncovered: generated.uncovered,
    trimmed: generated.trimmed,
    carried: generated.carried,
  }
}

function payloadFrom(
  constraints: Constraints,
  generated: GeneratedProgram,
  startAtWeek: number,
): ProgramPayload {
  return {
    split: generated.split,
    splitName: generated.splitName,
    weeks: generated.weeks,
    startAtWeek,
    constraints,
    report: reportFrom(generated),
    days: daysToPayload(generated.days),
  }
}

function refreshProgramViews(): void {
  revalidatePath('/program')
  revalidatePath('/today')
  revalidatePath('/insights')
}

/**
 * Builds the block and freezes it.
 *
 * The client previews the same generation locally — the engine is pure, so it runs in the
 * browser too — but the server regenerates rather than trusting what came back. The engine
 * is deterministic, so the two agree; the point is that a program is a database write, and a
 * database write does not take its contents from the client.
 *
 * What the block rotates away from is the active program, so the form says which one it
 * previewed against. If that is no longer the active one — a second submit, or a swap made on
 * another device — saving would write a block nobody saw, so it is refused instead. The same goes
 * for the sets carried from feedback, which move with every finished workout.
 */
export async function generateProgramAction(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser()

  const parsed = constraintsSchema.safeParse({
    daysPerWeek: Number(formData.get('daysPerWeek')),
    sessionMinutes: Number(formData.get('sessionMinutes')),
    availableEquipment: formData.getAll('availableEquipment'),
    priorityMuscles: formData.getAll('priorityMuscles'),
    experience: formData.get('experience'),
    excludedExerciseIds: formData.getAll('excludedExerciseIds'),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Those constraints do not add up.' }
  }

  const trainingDays = trainingDaysSchema(parsed.data.daysPerWeek).safeParse(
    formData.getAll('trainingDays').map(Number),
  )
  if (!trainingDays.success) {
    return { error: trainingDays.error.issues[0]?.message ?? 'Those days do not add up.' }
  }

  const [active, catalogue, budgets, avoidedIds] = await Promise.all([
    getActiveProgram(user.id),
    getProgrammableCatalogue(),
    getMuscleBudgets(),
    getAvoidedIds(user.id),
  ])
  if (catalogue.length === 0) {
    return { error: 'The exercise library is empty. An admin needs to publish something first.' }
  }

  if ((active?.id ?? '') !== (formData.get('previousProgramId') ?? '')) {
    refreshProgramViews()
    return {
      error: 'Your block has changed since this page opened. Go back to Program to see it.',
    }
  }

  if (parsed.data.excludedExerciseIds.join() !== avoidedIds.join()) {
    return {
      error: 'The lifts you never want have changed. Reload this page to see the new plan.',
    }
  }

  const previous = active ? await getBlockToReplace(user.id, active) : undefined
  // A workout finished since the preview can change the sets without changing the block.
  if (carriedKey(previous) !== (formData.get('carriedSets') ?? carriedKey(undefined))) {
    return {
      error: 'Your training log has changed since this page opened. Reload it to see the new plan.',
    }
  }

  const generated = generateProgram({
    constraints: parsed.data,
    catalogue,
    budgets,
    previous,
  })
  await saveProgram(user.id, {
    ...payloadFrom(parsed.data, generated, 1),
    trainingDays: trainingDays.data,
  })

  refreshProgramViews()
  redirect('/today')
}

/**
 * The middle path out of a block: the anchors stay, the accessories change, and the block keeps its
 * week count. A new frozen program is written rather than the current one edited, so every
 * session already logged still points at the plan it was performed under.
 */
export async function swapAccessoriesAction(): Promise<ActionResult> {
  const user = await requireUser()
  const program = await getActiveProgram(user.id)
  if (!program) return { error: 'There is no active block to change.' }

  const [catalogue, budgets, { painfulIds }] = await Promise.all([
    getProgrammableCatalogue(),
    getMuscleBudgets(),
    getPreviousBlock(user.id, program),
  ])

  const before = toComposedDays(program)
  const { days: after, trimmed } = swapAccessories(
    before,
    catalogue,
    {
      availableEquipment: new Set(program.constraints.availableEquipment),
      excludedIds: new Set(program.constraints.excludedExerciseIds),
      preferLowFatigue: program.constraints.sessionMinutes <= 45,
      painfulIds: new Set(painfulIds),
      experience: program.constraints.experience,
    },
    program.constraints.sessionMinutes,
  )

  const rotated = countRotated(before, after)
  if (rotated === 0) {
    return { error: 'Your equipment has no other option for any of these slots.' }
  }

  const targets = targetsAfterCuts(
    weeklyTargets(budgets, program.constraints.priorityMuscles, program.constraints.experience),
    program.report?.carried ?? {},
  )
  const ledger = buildVolumeLedger({
    days: after,
    targets,
    uncovered: program.report?.uncovered ?? [],
    // Whatever the clock took during this swap, plus whatever it had already taken.
    trimmed: [...(program.report?.trimmed ?? []), ...trimmed],
    catalogue,
    availableEquipment: new Set(program.constraints.availableEquipment),
    daysPerWeek: program.constraints.daysPerWeek,
    sessionMinutes: program.constraints.sessionMinutes,
  })

  await saveProgram(user.id, {
    split: program.split as Split,
    splitName: program.report?.splitName ?? program.name,
    weeks: program.weeks,
    startAtWeek: program.currentWeek,
    // The same block, continued. Without the lineage the new day ids would orphan every
    // session already logged this week and the app would offer them again.
    rootProgramId: program.rootProgramId,
    constraints: program.constraints,
    report: {
      ...carriedReport(program),
      // The swap can change how long a session takes — a unilateral replacement costs close
      // to double — so the minutes are recomputed rather than carried.
      estimatedMinutesPerDay: after.map((day) => estimateSessionMinutes(day.slots)),
      trimmed: [...(program.report?.trimmed ?? []), ...trimmed],
      ledger,
      notes: [
        {
          kind: 'REDISTRIBUTED',
          text: `${rotated} smaller ${rotated === 1 ? 'lift' : 'lifts'} swapped. The main lifts and their progress are untouched.`,
        },
        ...painNotes(painfulIds, after, catalogue),
        ...(trimmed.length > 0
          ? [
              {
                kind: 'UNCOVERED' as const,
                text: `${trimmed.length} slot${trimmed.length === 1 ? '' : 's'} came off the bottom: the replacements take longer than what they replaced and no longer fit ${program.constraints.sessionMinutes} minutes.`,
              },
            ]
          : []),
        ...ledger.shortfalls.map((shortfall) => ({
          kind: 'SHORTFALL' as const,
          text: `${shortfall.explanation} ${shortfall.options[0] ?? ''}`.trim(),
        })),
      ],
    },
    days: daysToPayload(after),
  })

  refreshProgramViews()
  return OK
}

/**
 * The third path out of a block: jump to the deload rather than grinding out the rest of the block.
 * Volume halves for the week, loads stay, and the next block starts from a rested athlete.
 */
export async function startDeloadAction(): Promise<ActionResult> {
  const user = await requireUser()
  const program = await getActiveProgram(user.id)
  if (!program) return { error: 'There is no active plan to change.' }

  const deloadWeek = program.weeks
  const progress = await getProgramProgress(user.id, program.rootProgramId)
  const week = trainingWeek(scheduleFor(program, progress))
  if (week === deloadWeek) return { error: 'You are already on the easy week.' }

  await setCurrentWeek(user.id, program.id, deloadWeek)
  refreshProgramViews()
  return OK
}

/**
 * Moves the training days without touching the plan. A different number of days is a different
 * split, so that still takes a new one.
 */
export async function setTrainingDaysAction(days: number[]): Promise<ActionResult> {
  const user = await requireUser()
  const program = await getActiveProgram(user.id)
  if (!program) return { error: 'There is no active plan to change.' }

  const parsed = trainingDaysSchema(program.constraints.daysPerWeek).safeParse(days)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Those days do not add up.' }
  }

  await setTrainingDays(user.id, parsed.data)
  refreshProgramViews()
  return OK
}

/**
 * Forgets that a lift hurt, before the 26 weeks are up.
 *
 * The running block is frozen and keeps its lifts; this only lets the next choice consider the
 * lift again. The report itself stays, so the block review still tells what happened, and a
 * weight that hurt last time is still not raised.
 */
export async function clearPainfulLiftAction(exerciseId: string): Promise<void> {
  const user = await requireUser()
  await clearPainfulLift(user.id, z.string().min(1).parse(exerciseId))
  revalidatePath('/settings')
  refreshProgramViews()
}

/**
 * The parts of a report that survive a change to an existing block.
 *
 * `uncovered` and `trimmed` are generation-time facts a rotation cannot recompute, so they
 * are carried rather than dropped — without them a shortfall that was caused by the clock
 * would start reporting itself as caused by the calendar.
 */
function carriedReport(program: StoredProgram) {
  return {
    splitName: program.report?.splitName ?? program.name,
    splitRationale: program.report?.splitRationale ?? '',
    estimatedMinutesPerDay: program.report?.estimatedMinutesPerDay ?? [],
    uncovered: program.report?.uncovered ?? [],
    trimmed: program.report?.trimmed ?? [],
    carried: program.report?.carried ?? {},
  }
}

function toComposedDays(program: StoredProgram) {
  return program.days.map((day) => ({
    key: day.name,
    name: day.name,
    dayIndex: day.dayIndex,
    slots: day.slots.map((slot) => ({
      order: slot.order,
      exercise: slot.exercise,
      role: slot.role,
      targetSets: slot.targetSets,
      repRangeLow: slot.repRangeLow,
      repRangeHigh: slot.repRangeHigh,
      restSeconds: slot.restSeconds,
      supersetGroup: slot.supersetGroup,
    })),
  }))
}
