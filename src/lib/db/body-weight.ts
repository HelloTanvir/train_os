import 'server-only'
import type { BodyWeightInput } from '@/lib/validation/body-weight'
import { db } from './client'

const RECENT = 5

export interface BodyWeightEntry {
  id: string
  /** The day on the user's calendar, as YYYY-MM-DD. */
  date: string
  weight: number
}

/** The last few, newest first. */
export async function getBodyWeights(userId: string): Promise<BodyWeightEntry[]> {
  const rows = await db().bodyMetric.findMany({
    where: { userId },
    orderBy: { date: 'desc' },
    take: RECENT,
    select: { id: true, date: true, weight: true },
  })
  return rows.map((row) => ({ ...row, date: row.date.toISOString().slice(0, 10) }))
}

/** One a day: a second one the same day replaces the first. */
export async function saveBodyWeight(
  userId: string,
  { date, weight }: BodyWeightInput,
): Promise<void> {
  const day = new Date(date)
  await db().bodyMetric.upsert({
    where: { userId_date: { userId, date: day } },
    create: { userId, date: day, weight },
    update: { weight },
  })
}

export async function deleteBodyWeight(userId: string, id: string): Promise<void> {
  await db().bodyMetric.deleteMany({ where: { id, userId } })
}
