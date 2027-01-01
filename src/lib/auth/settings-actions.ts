'use server'

import { revalidatePath } from 'next/cache'
import { requireUser } from '@/lib/auth/guards'
import { db } from '@/lib/db/client'
import { deleteGymWeights, saveGymWeights } from '@/lib/db/gym'
import { unitSchema, type Unit } from '@/lib/validation/domain'
import { gymWeightsSchema, type GymWeights } from '@/lib/validation/gym'

export interface SettingsResult {
  error: string | null
}

/**
 * The unit every weight in the app is shown and logged in.
 *
 * Changing it does not convert anything. A logged set records what was on the bar, and
 * rewriting history to two-decimal kilograms because someone switched their preference would
 * turn every past number into an approximation of itself.
 */
export async function setUnitPreferenceAction(
  _previous: SettingsResult,
  formData: FormData,
): Promise<SettingsResult> {
  const user = await requireUser()

  const parsed = unitSchema.safeParse(formData.get('unitPreference'))
  if (!parsed.success) return { error: 'That is not a unit Ledger knows.' }

  await db().user.update({ where: { id: user.id }, data: { unitPreference: parsed.data } })

  revalidatePath('/settings')
  revalidatePath('/today')
  return { error: null }
}

/**
 * The unit comes from the form, not the account: the numbers were typed in it, and the account may
 * have been switched on another device since.
 */
export async function saveGymWeightsAction(unit: Unit, weights: GymWeights): Promise<void> {
  const user = await requireUser()
  const known = unitSchema.parse(unit)
  await saveGymWeights(user.id, known, gymWeightsSchema(known).parse(weights))
  revalidatePath('/settings')
  revalidatePath('/today')
}

export async function deleteGymWeightsAction(unit: Unit): Promise<void> {
  const user = await requireUser()
  await deleteGymWeights(user.id, unitSchema.parse(unit))
  revalidatePath('/settings')
  revalidatePath('/today')
}
