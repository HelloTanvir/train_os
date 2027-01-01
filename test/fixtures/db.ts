import { db } from '@/lib/db/client'
import { getMuscleBudgets, getProgrammableCatalogue } from '@/lib/db/programs'
import { saveProgram } from '@/lib/db/programs-write'
import { DEFAULT_CONSTRAINTS } from '@/lib/program/defaults'
import type { Constraints } from '@/lib/program/constraints'
import { generateProgram } from '@/lib/program/generate'

/** Everything a database-backed test creates is namespaced so cleanup cannot miss it. */
export const TEST_EMAIL_DOMAIN = '@ledger-integration.test'

export async function createTestUser(name: string) {
  const id = `test-${name}`
  await db().user.deleteMany({ where: { id } })

  return db().user.create({
    data: { id, email: `${name}${TEST_EMAIL_DOMAIN}`, displayName: name },
    select: { id: true, email: true, displayName: true, unitPreference: true },
  })
}

export async function deleteTestUsers(): Promise<void> {
  await db().user.deleteMany({ where: { email: { endsWith: TEST_EMAIL_DOMAIN } } })
}

/** Generates and freezes a real block for a test user, using the real seeded library. */
export async function giveUserAProgram(
  userId: string,
  overrides: Partial<Constraints> = {},
  /** Set to continue an existing block rather than start a new one. */
  rootProgramId?: string,
): Promise<string> {
  const constraints: Constraints = { ...DEFAULT_CONSTRAINTS, ...overrides }
  const [catalogue, budgets] = await Promise.all([getProgrammableCatalogue(), getMuscleBudgets()])
  const generated = generateProgram({ constraints, catalogue, budgets })

  return saveProgram(userId, {
    split: generated.split,
    splitName: generated.splitName,
    weeks: generated.weeks,
    startAtWeek: 1,
    ...(rootProgramId ? { rootProgramId } : {}),
    constraints,
    report: {
      splitName: generated.splitName,
      splitRationale: generated.splitRationale,
      estimatedMinutesPerDay: generated.estimatedMinutesPerDay,
      ledger: generated.ledger,
      notes: generated.notes,
      uncovered: generated.uncovered,
      trimmed: generated.trimmed,
      carried: generated.carried,
    },
    days: generated.days.map((day) => ({
      dayIndex: day.dayIndex,
      name: day.name,
      slots: day.slots.map((slot) => ({
        exerciseId: slot.exercise.id,
        order: slot.order,
        role: slot.role,
        targetSets: slot.targetSets,
        repRangeLow: slot.repRangeLow,
        repRangeHigh: slot.repRangeHigh,
        restSeconds: slot.restSeconds,
        supersetGroup: slot.supersetGroup,
        hasDropSet: slot.hasDropSet,
      })),
    })),
  })
}
