'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireUser } from '@/lib/auth/guards'
import { saveChangedLifts } from '@/lib/db/changed-lifts'
import { db } from '@/lib/db/client'
import { setAvoided, setLiftNote } from '@/lib/db/lift-preferences'
import { getActiveProgram, getLiftChoices } from '@/lib/db/programs'
import { liftNoteSchema } from '@/lib/validation/session'
import { withoutLift } from './avoid'
import { swapInPlan } from './plan-swap'
import { PLANS } from './plans'

const idSchema = z.string().min(1)

export interface AvoidResult {
  /** What happened to the plan the user is on, or null when the lift was not in it. */
  planChange: string | null
}

/**
 * Never chooses a lift for this user again, and takes it out of the plan they are on.
 *
 * Remembered before the plan changes, so if that fails, asking again finishes the job.
 */
export async function avoidLiftAction(exerciseId: string): Promise<AvoidResult> {
  const user = await requireUser()
  const lift = await db().exercise.findUniqueOrThrow({
    where: { id: idSchema.parse(exerciseId) },
    select: { id: true, name: true },
  })
  await setAvoided(user.id, lift.id, true)
  const planChange = await dropFromPlan(user.id, lift)
  refresh()
  return { planChange }
}

async function dropFromPlan(
  userId: string,
  lift: { id: string; name: string },
): Promise<string | null> {
  const program = await getActiveProgram(userId)
  const isPlanned = program?.days.some((day) =>
    day.slots.some((slot) => slot.exercise.id === lift.id),
  )
  if (!program || !isPlanned) return null

  const { catalogue, candidates } = await getLiftChoices(userId, program)
  const { days, replacement, removed } = withoutLift(
    program.days.map((day) => ({ ...day, key: day.name })),
    lift.id,
    candidates,
    new Set(program.constraints.availableEquipment),
    program.constraints,
  )
  if (!replacement && !removed) {
    return 'It stays in your current plan, because nothing else fits there.'
  }

  const planChange = [
    replacement && `${replacement.name} takes its place.`,
    removed && 'Nothing else your equipment allows does the same job, so its sets come off.',
  ]
    .filter(Boolean)
    .join(' ')
  await saveChangedLifts(userId, program, {
    days,
    catalogue,
    note: `You never want ${lift.name}. ${planChange}`,
  })
  return planChange
}

/**
 * Puts another lift in a lift's place for the rest of the plan. Resolves with why it did not.
 *
 * The new lift is checked here as it was when it was offered: the page may be a saved copy.
 */
export async function swapInPlanAction(
  fromId: string,
  toId: string,
): Promise<{ error: string | null }> {
  const user = await requireUser()
  const ids = { from: idSchema.parse(fromId), to: idSchema.parse(toId) }
  const program = await getActiveProgram(user.id)
  const from = program?.days
    .flatMap((day) => day.slots)
    .find(({ exercise }) => exercise.id === ids.from)?.exercise
  if (!program || !from) return { error: 'That lift is not in your plan any more.' }

  const { catalogue, candidates } = await getLiftChoices(user.id, program)
  const to = candidates.find(({ id }) => id === ids.to)
  const days =
    to &&
    swapInPlan(
      program.days.map((day) => ({ ...day, key: day.name })),
      from.id,
      to,
      new Set(program.constraints.availableEquipment),
      program.constraints,
      PLANS[program.constraints.plan].anchorReps,
    )
  if (!days) return { error: 'That lift does not fit there. Nothing was changed.' }

  await saveChangedLifts(user.id, program, {
    days,
    catalogue,
    note: `You swapped ${from.name} for ${to.name}. The number of sets is unchanged.`,
    swappedOut: [from.id],
  })
  refresh()
  return { error: null }
}

/** New plans and swaps may choose the lift again. The current plan is frozen and stays. */
export async function allowLiftAction(exerciseId: string): Promise<void> {
  const user = await requireUser()
  await setAvoided(user.id, idSchema.parse(exerciseId), false)
  refresh()
}

export async function saveLiftNoteAction(exerciseId: string, note: string): Promise<void> {
  const user = await requireUser()
  await setLiftNote(user.id, idSchema.parse(exerciseId), liftNoteSchema.parse(note))
}

function refresh(): void {
  revalidatePath('/program')
  revalidatePath('/today')
  revalidatePath('/insights')
  revalidatePath('/settings')
  revalidatePath('/library', 'layout')
}
