'use server'

import { revalidatePath } from 'next/cache'
import { requireContentAdmin, requireSuperAdmin } from '@/lib/auth/guards'
import { findAdminExercise } from '@/lib/db/admin-exercises'
import { changedFields, saveExercise, saveGuide } from '@/lib/db/admin-exercises-write'
import { ModerationRefused, deleteUser, setUserBlocked, setUserRole } from '@/lib/db/admin-people'
import { db } from '@/lib/db/client'
import { isUniqueViolation } from '@/lib/db/errors'
import {
  deleteUserSchema,
  exerciseFlagsSchema,
  exerciseFormSchema,
  guideFormSchema,
  roleChangeSchema,
} from '@/lib/validation/admin'
import { deleteExerciseMedia, uploadExerciseMedia } from './media'

export interface AdminResult {
  error: string | null
}

const OK: AdminResult = { error: null }

function refreshAdmin(): void {
  revalidatePath('/admin')
  revalidatePath('/admin/exercises')
  revalidatePath('/admin/people')
}

function checkbox(value: FormDataEntryValue | null): boolean {
  return value === 'on' || value === 'true'
}

export async function saveExerciseAction(
  _previous: AdminResult,
  formData: FormData,
): Promise<AdminResult> {
  const admin = await requireContentAdmin()
  const id = (formData.get('id') as string | null) || null

  const parsed = exerciseFormSchema.safeParse({
    slug: formData.get('slug'),
    name: formData.get('name'),
    movementPattern: formData.get('movementPattern') ?? '',
    primaryMuscle: formData.get('primaryMuscle'),
    secondaryMuscles: formData.getAll('secondaryMuscles'),
    equipment: formData.get('equipment'),
    fatigueCost: formData.get('fatigueCost'),
    kneeLoad: formData.get('kneeLoad'),
    hipLoad: formData.get('hipLoad'),
    lowerBackLoad: formData.get('lowerBackLoad'),
    shoulderLoad: formData.get('shoulderLoad'),
    elbowLoad: formData.get('elbowLoad'),
    wristLoad: formData.get('wristLoad'),
    isUnilateral: checkbox(formData.get('isUnilateral')),
    isStretchBiased: checkbox(formData.get('isStretchBiased')),
    defaultRepLow: formData.get('defaultRepLow'),
    defaultRepHigh: formData.get('defaultRepHigh'),
    isProgrammable: checkbox(formData.get('isProgrammable')),
    status: formData.get('status'),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Check the fields and try again.' }
  }

  const existing = id ? await findAdminExercise(id) : null
  const edited = existing ? changedFields(existing, parsed.data) : []

  try {
    await saveExercise(id, parsed.data, admin.id, edited)
  } catch (error) {
    // Only a genuine unique collision is a slug collision. Reporting every failure as one
    // sent an admin hunting for a duplicate that did not exist while the real cause — a row
    // deleted by someone else mid-edit, a dropped connection — went unreported.
    if (isUniqueViolation(error)) {
      return { error: `Something else already uses the slug "${parsed.data.slug}".` }
    }
    console.error(error)
    return { error: 'That did not save. Reload the page and try again.' }
  }

  refreshAdmin()
  return OK
}

export async function saveGuideAction(exerciseId: string, guide: unknown): Promise<AdminResult> {
  await requireContentAdmin()

  const parsed = guideFormSchema.safeParse(guide)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'That guide is not complete.' }
  }

  await saveGuide(exerciseId, parsed.data)
  refreshAdmin()
  return OK
}

/**
 * The publish and programmable toggles, which are the two the admin table uses most.
 *
 * The flags are parsed rather than spread. A server action takes whatever the caller sends,
 * so spreading the argument straight into a Prisma update let any content admin write any
 * column on any exercise — slug, source, primaryMuscle — through an endpoint that looks like
 * a two-state toggle.
 */
export async function setExerciseFlagsAction(
  exerciseId: string,
  flags: unknown,
): Promise<AdminResult> {
  const admin = await requireContentAdmin()

  const parsed = exerciseFlagsSchema.safeParse(flags)
  if (!parsed.success) return { error: 'That is not a change this control can make.' }

  const exercise = await db().exercise.findUnique({
    where: { id: exerciseId },
    select: { movementPattern: true, editedFields: true },
  })
  if (!exercise) return { error: 'That exercise no longer exists.' }

  if (parsed.data.isProgrammable && exercise.movementPattern === null) {
    return {
      error: 'The engine picks by movement pattern, so give it one before making it programmable.',
    }
  }

  await db().exercise.update({
    where: { id: exerciseId },
    data: {
      ...parsed.data,
      // Set union, not push: toggling a flag off and straight back on used to leave two
      // identical entries and freeze the field against the seed for good.
      editedFields: [...new Set([...exercise.editedFields, ...Object.keys(parsed.data)])],
      editedByUserId: admin.id,
      editedAt: new Date(),
    },
  })

  refreshAdmin()
  return OK
}

export async function uploadMediaAction(
  _previous: AdminResult,
  formData: FormData,
): Promise<AdminResult> {
  await requireContentAdmin()

  const exerciseId = String(formData.get('exerciseId') ?? '')
  const file = formData.get('file')
  const order = Number(formData.get('order') ?? 0)
  const angle = (formData.get('angle') as string | null)?.trim() || null

  if (!(file instanceof File) || file.size === 0) return { error: 'Pick a file first.' }

  const exercise = await db().exercise.findUnique({
    where: { id: exerciseId },
    select: { slug: true },
  })
  if (!exercise) return { error: 'That exercise no longer exists.' }

  try {
    await uploadExerciseMedia({ exerciseId, slug: exercise.slug, order, angle, file })
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Upload failed.' }
  }

  refreshAdmin()
  return OK
}

export async function deleteMediaAction(mediaId: string): Promise<AdminResult> {
  await requireContentAdmin()
  await deleteExerciseMedia(mediaId)
  refreshAdmin()
  return OK
}

function actorFrom(admin: Awaited<ReturnType<typeof requireSuperAdmin>>) {
  return { id: admin.id, role: admin.role, status: admin.status, email: admin.email }
}

function moderationError(error: unknown): AdminResult {
  if (error instanceof ModerationRefused) return { error: error.message }
  throw error
}

export async function setBlockedAction(
  targetUserId: string,
  blocked: boolean,
): Promise<AdminResult> {
  const admin = await requireSuperAdmin()
  try {
    await setUserBlocked(actorFrom(admin), targetUserId, blocked)
  } catch (error) {
    return moderationError(error)
  }
  refreshAdmin()
  return OK
}

export async function setRoleAction(
  _previous: AdminResult,
  formData: FormData,
): Promise<AdminResult> {
  const admin = await requireSuperAdmin()

  const parsed = roleChangeSchema.safeParse({
    userId: formData.get('userId'),
    role: formData.get('role'),
  })
  if (!parsed.success) return { error: 'That is not a role this panel can assign.' }

  try {
    await setUserRole(actorFrom(admin), parsed.data.userId, parsed.data.role)
  } catch (error) {
    return moderationError(error)
  }
  refreshAdmin()
  return OK
}

/**
 * Deletion, behind a confirmation the user has to type.
 *
 * The confirmation is the account's own email rather than a generic word, because the thing
 * being destroyed is a specific person's entire history and the typing should be about
 * *them*, not about getting past a dialog.
 */
export async function deleteUserAction(
  _previous: AdminResult,
  formData: FormData,
): Promise<AdminResult> {
  const admin = await requireSuperAdmin()

  const parsed = deleteUserSchema.safeParse({
    userId: formData.get('userId'),
    confirmation: formData.get('confirmation'),
  })
  if (!parsed.success) return { error: 'Type the account’s email address to confirm.' }

  const target = await db().user.findUnique({
    where: { id: parsed.data.userId },
    select: { email: true },
  })
  if (!target) return { error: 'That account no longer exists.' }

  if (parsed.data.confirmation.trim().toLowerCase() !== target.email.toLowerCase()) {
    return { error: 'That does not match the account’s email address.' }
  }

  try {
    await deleteUser(actorFrom(admin), parsed.data.userId, 'typed confirmation')
  } catch (error) {
    return moderationError(error)
  }
  refreshAdmin()
  return OK
}
