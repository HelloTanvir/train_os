'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireUser } from '@/lib/auth/guards'
import { saveChangedLifts } from '@/lib/db/changed-lifts'
import { db } from '@/lib/db/client'
import { setAvoided, setLiftNote } from '@/lib/db/lift-preferences'
import { getActiveProgram, getPreviousBlock, getProgrammableCatalogue } from '@/lib/db/programs'
import { liftNoteSchema } from '@/lib/validation/session'
import { withoutLift } from './avoid'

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

  const [catalogue, { painfulIds }] = await Promise.all([
    getProgrammableCatalogue(),
    getPreviousBlock(userId, program),
  ])
  const unwanted = new Set([...painfulIds, ...program.constraints.excludedExerciseIds])
  const { days, replacement, removed } = withoutLift(
    program.days.map((day) => ({ ...day, key: day.name })),
    lift.id,
    catalogue.filter(({ id }) => !unwanted.has(id)),
    new Set(program.constraints.availableEquipment),
    program.constraints.supersets,
    program.constraints.experience,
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
