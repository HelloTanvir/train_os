'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireUser } from '@/lib/auth/guards'
import { deleteBodyWeight, saveBodyWeight } from '@/lib/db/body-weight'
import { bodyWeightSchema, type BodyWeightInput } from '@/lib/validation/body-weight'

export async function saveBodyWeightAction(input: BodyWeightInput): Promise<void> {
  const user = await requireUser()
  await saveBodyWeight(user.id, bodyWeightSchema.parse(input))
  revalidatePath('/insights')
}

export async function deleteBodyWeightAction(id: string): Promise<void> {
  const user = await requireUser()
  await deleteBodyWeight(user.id, z.string().min(1).parse(id))
  revalidatePath('/insights')
}
