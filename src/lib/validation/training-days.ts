import { z } from 'zod'

/** The weekdays someone trains on, Sunday as 0. Empty means whenever it suits them. */
export function trainingDaysSchema(daysPerWeek: number) {
  return z
    .array(z.number().int().min(0).max(6))
    .refine((days) => new Set(days).size === days.length, 'Duplicate day.')
    .refine(
      (days) => days.length === 0 || days.length === daysPerWeek,
      `Pick ${daysPerWeek} days, or none.`,
    )
}
