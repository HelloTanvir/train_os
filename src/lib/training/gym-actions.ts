'use server'

import { revalidatePath } from 'next/cache'
import { requireUser } from '@/lib/auth/guards'
import { deleteGymWeights, saveGymWeights } from '@/lib/db/gym'
import { unitSchema, type Unit } from '@/lib/validation/domain'
import { gymWeightsSchema, type GymWeights } from '@/lib/validation/gym'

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
