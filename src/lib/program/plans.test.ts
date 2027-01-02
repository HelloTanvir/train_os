import { describe, expect, it } from 'vitest'
import {
  BUDGETED_MUSCLES,
  planSchema,
  PROGRAMMABLE_EQUIPMENT,
  type BudgetedMuscle,
  type Plan,
} from '@/lib/validation/domain'
import { catalogueWithout, fullCatalogue } from '@test/fixtures/catalogue'
import { DEFAULT_MUSCLE_BUDGETS } from './budget'
import { MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION, directSets, previousBlockOf } from './compose'
import { constraintsSchema, type Constraints } from './constraints'
import { DEFAULT_CONSTRAINTS } from './defaults'
import { weeklyTotals } from './fill'
import { generateProgram } from './generate'
import { canChoosePlan, daysOffered, focusMuscles, PLANS } from './plans'
import { missingRequiredPatterns, selectSplit, undertrainedMuscles } from './split'
import { SPLIT_BY_DAYS } from './templates'

const WEEKS = planSchema.options.flatMap((plan) =>
  daysOffered(plan).map((days) => [plan, days] as const),
)
const FOCUSED = planSchema.options.filter((plan) => PLANS[plan].focus.length > 0)

const build = (overrides: Partial<Constraints> = {}, catalogue = fullCatalogue()) =>
  generateProgram({ constraints: { ...DEFAULT_CONSTRAINTS, ...overrides }, catalogue })
const setsFor = (plan: Plan, muscle: BudgetedMuscle) =>
  weeklyTotals(build({ plan }).days).get(muscle) ?? 0

describe('every week of every plan', () => {
  it.each(WEEKS)('%s at %i days trains each muscle twice and every movement once', (plan, days) => {
    const split = selectSplit(days, plan)
    expect(split.days).toHaveLength(days)
    expect(undertrainedMuscles(split.days)).toEqual([])
    expect(missingRequiredPatterns(split.days)).toEqual([])
  })

  it('leaves the balanced weeks as they were', () => {
    for (const days of daysOffered('BALANCED')) {
      expect(selectSplit(days, 'BALANCED')).toBe(SPLIT_BY_DAYS[days])
    }
  })

  it('refuses a number of days the plan does not come in', () => {
    expect(() => selectSplit(3, 'BIGGER_ARMS')).toThrow('Bigger arms has no 3-day week')
  })
})

describe('a plan with a focus', () => {
  it.each(FOCUSED)('%s gives its muscles clearly more than the balanced plan', (plan) => {
    for (const muscle of PLANS[plan].focus) {
      expect(setsFor(plan, muscle)).toBeGreaterThanOrEqual(setsFor('BALANCED', muscle) + 3)
    }
  })

  it.each(FOCUSED)('%s keeps every muscle at its weekly minimum in an hour', (plan) => {
    const short = BUDGETED_MUSCLES.filter(
      (muscle) => setsFor(plan, muscle) < DEFAULT_MUSCLE_BUDGETS[muscle].floor,
    )
    expect(short).toEqual([])
  })

  it.each(FOCUSED)('%s keeps to the clock, the daily limit and the ceilings', (plan) => {
    for (const sessionMinutes of [45, 60, 90] as const) {
      for (const experience of ['INTERMEDIATE', 'ADVANCED'] as const) {
        const program = build({ plan, sessionMinutes, experience })
        expect(Math.max(...program.estimatedMinutesPerDay)).toBeLessThanOrEqual(sessionMinutes)
        expect(program.ledger.rows.filter((row) => row.isOverCeiling)).toEqual([])
        for (const day of program.days) {
          for (const muscle of BUDGETED_MUSCLES) {
            expect(directSets(day, muscle)).toBeLessThanOrEqual(
              MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION,
            )
          }
        }
      }
    }
  })

  it.each(FOCUSED)('%s still fits the gym and the lifts to avoid', (plan) => {
    const avoided = build({ plan }).days[0]!.slots[0]!.exercise.id
    const availableEquipment = PROGRAMMABLE_EQUIPMENT.filter((kind) => kind !== 'BARBELL')
    const lifts = build({ plan, availableEquipment, excludedExerciseIds: [avoided] }).days.flatMap(
      (day) => day.slots.map((slot) => slot.exercise),
    )
    expect(lifts.some(({ equipment }) => equipment === 'BARBELL')).toBe(false)
    expect(lifts.map(({ id }) => id)).not.toContain(avoided)
  })

  it.each(FOCUSED)('%s keeps main lifts from the block before where it has room', (plan) => {
    const before = previousBlockOf(build().days)
    const after = generateProgram({
      constraints: { ...DEFAULT_CONSTRAINTS, plan },
      catalogue: fullCatalogue(),
      previous: before,
    })
    const kept = previousBlockOf(after.days).anchorIds.filter((id) => before.anchorIds.includes(id))
    expect(kept.length).toBeGreaterThanOrEqual(3)
  })

  it('never advises days or priorities the plan does not take', () => {
    for (const sessionMinutes of [45, 60] as const) {
      const text = build({ plan: 'BIGGER_ARMS', sessionMinutes }, catalogueWithout(['CABLE']))
        .ledger.shortfalls.flatMap(({ explanation, options }) => [explanation, ...options])
        .join(' ')
      expect(text).not.toMatch(/5 days|priority muscle/)
    }
  })

  it('has one focus, its own, whatever else is named', () => {
    expect(focusMuscles({ plan: 'LEGS_GLUTES', priorityMuscles: ['CHEST'] })).toEqual([
      'QUADS',
      'GLUTES',
    ])
    expect(focusMuscles({ plan: 'BALANCED', priorityMuscles: ['CHEST'] })).toEqual(['CHEST'])
  })
})

describe('choosing a plan', () => {
  it('reads a block from before there were plans as balanced', () => {
    const old = { ...DEFAULT_CONSTRAINTS, plan: undefined }
    expect(constraintsSchema.parse(old).plan).toBe('BALANCED')
  })

  it('refuses days the plan does not come in, and says which it takes', () => {
    const result = constraintsSchema.safeParse({
      ...DEFAULT_CONSTRAINTS,
      plan: 'BIGGER_ARMS',
      daysPerWeek: 3,
    })
    expect(result.error?.issues[0]?.message).toBe('Bigger arms takes 4 days a week.')
  })

  it('gives somebody in their first months the balanced plan only', () => {
    expect(planSchema.options.filter((plan) => canChoosePlan(plan, 'BEGINNER'))).toEqual([
      'BALANCED',
    ])
    const result = constraintsSchema.safeParse({
      ...DEFAULT_CONSTRAINTS,
      plan: 'LEGS_GLUTES',
      experience: 'BEGINNER',
    })
    expect(result.success).toBe(false)
  })
})
