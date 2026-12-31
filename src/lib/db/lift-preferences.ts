import 'server-only'
import { db } from './client'

/** Lifts the user never wants, in a fixed order so two readings of the same list compare equal. */
export async function getAvoidedIds(userId: string): Promise<string[]> {
  const rows = await db().liftPreference.findMany({
    where: { userId, isAvoided: true },
    orderBy: { exerciseId: 'asc' },
    select: { exerciseId: true },
  })
  return rows.map((row) => row.exerciseId)
}

export interface AvoidedLift {
  id: string
  name: string
}

export async function getAvoidedLifts(userId: string): Promise<AvoidedLift[]> {
  const rows = await db().liftPreference.findMany({
    where: { userId, isAvoided: true },
    orderBy: { exercise: { name: 'asc' } },
    select: { exercise: { select: { id: true, name: true } } },
  })
  return rows.map((row) => row.exercise)
}

export async function setAvoided(
  userId: string,
  exerciseId: string,
  isAvoided: boolean,
): Promise<void> {
  await db().liftPreference.upsert({
    where: { userId_exerciseId: { userId, exerciseId } },
    create: { userId, exerciseId, isAvoided },
    update: { isAvoided },
  })
}

export async function getLiftPreference(
  userId: string,
  exerciseId: string,
): Promise<{ note: string | null; isAvoided: boolean }> {
  const row = await db().liftPreference.findUnique({
    where: { userId_exerciseId: { userId, exerciseId } },
    select: { note: true, isAvoided: true },
  })
  return row ?? { note: null, isAvoided: false }
}

export async function getLiftNotes(
  userId: string,
  exerciseIds: readonly string[],
): Promise<Map<string, string>> {
  const rows = await db().liftPreference.findMany({
    where: { userId, exerciseId: { in: [...exerciseIds] }, note: { not: null } },
    select: { exerciseId: true, note: true },
  })
  return new Map(rows.flatMap(({ exerciseId, note }) => (note ? [[exerciseId, note]] : [])))
}

/** An empty note takes it away. */
export async function setLiftNote(userId: string, exerciseId: string, note: string): Promise<void> {
  await db().liftPreference.upsert({
    where: { userId_exerciseId: { userId, exerciseId } },
    create: { userId, exerciseId, note: note || null },
    update: { note: note || null },
  })
}
