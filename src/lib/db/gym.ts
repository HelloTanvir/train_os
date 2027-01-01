import 'server-only'
import type { Unit } from '@/lib/validation/domain'
import type { GymWeights } from '@/lib/validation/gym'
import { db } from './client'

/** What the user's gym has in this unit, or null when they have not said. */
export async function getGymWeights(userId: string, unit: Unit): Promise<GymWeights | null> {
  return db().gymEquipment.findUnique({
    where: { userId_unit: { userId, unit } },
    select: { dumbbells: true, plates: true },
  })
}

export async function saveGymWeights(
  userId: string,
  unit: Unit,
  weights: GymWeights,
): Promise<void> {
  await db().gymEquipment.upsert({
    where: { userId_unit: { userId, unit } },
    create: { userId, unit, ...weights },
    update: weights,
  })
}

/** Back to the usual steps. */
export async function deleteGymWeights(userId: string, unit: Unit): Promise<void> {
  await db().gymEquipment.deleteMany({ where: { userId, unit } })
}
