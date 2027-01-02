import { describe, expect, it } from 'vitest'
import type { BudgetedMuscle } from '@/lib/validation/domain'
import { fullCatalogue } from '@test/fixtures/catalogue'
import { weeklyTargets, DEFAULT_MUSCLE_BUDGETS } from './budget'
import {
  describeCarriedSets,
  learnCarriedSets,
  type AnsweredWorkout,
  type Carried,
  type CarriedSets,
} from './carry'
import { previousBlockOf } from './compose'
import type { Constraints } from './constraints'
import { DEFAULT_CONSTRAINTS } from './defaults'
import { generateProgram } from './generate'
import { estimateSessionSeconds } from './time'

const RIGHT = { pump: 1, soreness: 1, jointPain: 0, workload: 1 }
const EASY = { ...RIGHT, workload: 0 }
const TOO_MUCH = { ...RIGHT, workload: 2 }

/** A day with one three-set chest accessory and a main lift, done in full. */
function workout(
  feedback: AnsweredWorkout['feedback'],
  { added = 0, undone = 0, isDeload = false } = {},
): AnsweredWorkout {
  const slot = (role: 'ANCHOR' | 'ISOLATION', primaryMuscle: string, effectiveSets: number) => ({
    role,
    plannedSets: effectiveSets,
    effectiveSets,
    doneSets: effectiveSets,
    exercise: { primaryMuscle },
  })
  const chest = slot('ISOLATION', 'CHEST', 3)
  return {
    isDeload,
    feedback,
    slots: [
      slot('ANCHOR', 'QUADS', 4),
      { ...chest, effectiveSets: 3 + added, doneSets: 3 + added - undone },
    ],
  }
}

function learn(
  workouts: AnsweredWorkout[],
  {
    carried = {},
    days = 1,
    isLongBreak = false,
  }: Partial<{
    carried: CarriedSets
    days: number
    isLongBreak: boolean
  }> = {},
) {
  const day = { slots: workout(RIGHT).slots }
  return learnCarriedSets({
    carried,
    workouts,
    days: Array.from({ length: days }, () => day),
    isLongBreak,
  })
}

const times = (count: number, entry: AnsweredWorkout) => Array.from({ length: count }, () => entry)

describe('what a block teaches about sets', () => {
  it('adds for easy blocks, cuts for hard ones, and leaves a good one alone', () => {
    expect(learn(times(5, workout(EASY)))).toEqual({ CHEST: 1 })
    expect(learn(times(5, workout(TOO_MUCH)))).toEqual({ CHEST: -1 })
    expect(learn(times(5, workout({ ...RIGHT, soreness: 2 })))).toEqual({ CHEST: -1 })
    expect(learn(times(5, workout(RIGHT)))).toEqual({})
  })

  it('keeps an added set that felt right', () => {
    expect(learn(times(5, workout(RIGHT, { added: 1 })))).toEqual({ CHEST: 1 })
    expect(learn(times(5, workout(TOO_MUCH, { added: 1 })))).toEqual({})
  })

  /** Both add a set the next week, so carrying those changes would grow every block for ever. */
  it('does not grow because the user never gets sore or pumped', () => {
    expect(learn(times(5, workout({ ...RIGHT, soreness: 0, pump: 0 })))).toEqual({})
    expect(learn(times(5, workout({ ...TOO_MUCH, soreness: 0, pump: 0 })))).toEqual({ CHEST: -1 })
  })

  it('is not moved by one odd day', () => {
    expect(learn([...times(4, workout(RIGHT)), workout(TOO_MUCH)])).toEqual({})
  })

  it('counts each day the muscle is trained, up to two sets a block', () => {
    expect(learn(times(6, workout(EASY)), { days: 2 })).toEqual({ CHEST: 2 })
    expect(learn(times(9, workout(EASY)), { days: 3 })).toEqual({ CHEST: 2 })
  })

  it('needs three workouts, and until then keeps what was carried', () => {
    expect(learn(times(2, workout(EASY)))).toEqual({})
    expect(learn(times(2, workout(EASY)), { carried: { CHEST: -2 } })).toEqual({ CHEST: -2 })
  })

  it('builds on earlier blocks, never past four sets', () => {
    expect(learn(times(5, workout(EASY)), { carried: { CHEST: 2 } })).toEqual({ CHEST: 3 })
    expect(learn(times(5, workout(EASY)), { carried: { CHEST: 4 } })).toEqual({ CHEST: 4 })
    expect(learn(times(5, workout(TOO_MUCH)), { carried: { CHEST: -4 } })).toEqual({ CHEST: -4 })
  })

  it('ignores the deload', () => {
    expect(learn(times(5, workout(EASY, { isDeload: true })))).toEqual({})
  })

  it('does not take an unfinished workout for an easy one', () => {
    expect(learn(times(5, workout(EASY, { undone: 1 })))).toEqual({})
    expect(learn(times(5, workout(TOO_MUCH, { undone: 1 })))).toEqual({ CHEST: -1 })
  })

  it('never raises a muscle trained on a day that hurt, even in the deload', () => {
    const hurt = { ...EASY, jointPain: 2 }
    const carried = { CHEST: 2 }
    expect(learn([...times(5, workout(EASY)), workout(hurt)], { carried })).toEqual({})
    expect(
      learn([...times(5, workout(EASY)), workout(hurt, { isDeload: true })], { carried }),
    ).toEqual({})
    expect(learn([...times(5, workout(TOO_MUCH)), workout(hurt)])).toEqual({ CHEST: -1 })
  })

  it('drops extra sets after a long break and keeps cuts', () => {
    expect(learn([], { carried: { CHEST: 2, BACK: -2 }, isLongBreak: true })).toEqual({ BACK: -2 })
  })

  it('never carries anything for a muscle trained only by its main lift', () => {
    expect(learn(times(5, workout(EASY)))).not.toHaveProperty('QUADS')
  })
})

describe('building a block on what was carried', () => {
  const catalogue = fullCatalogue()
  const build = (
    sets: CarriedSets | null,
    overrides: Partial<Constraints> = {},
    settings: Partial<Carried> = {},
  ) => {
    const constraints: Constraints = { ...DEFAULT_CONSTRAINTS, sessionMinutes: 90, ...overrides }
    const carried: Carried = {
      sets: sets ?? {},
      plan: 'BALANCED',
      priorityMuscles: [],
      experience: 'INTERMEDIATE',
    }
    return generateProgram({
      constraints,
      catalogue,
      ...(sets && { previous: { ...previousBlockOf([]), carried: { ...carried, ...settings } } }),
    })
  }
  type Built = ReturnType<typeof build>
  const setsOf = (program: Built, muscle: BudgetedMuscle, isAnchor = false) =>
    program.days
      .flatMap((day) => day.slots)
      .filter((s) => s.exercise.primaryMuscle === muscle && (s.role === 'ANCHOR') === isAnchor)
      .reduce((sum, slot) => sum + slot.targetSets, 0)
  const note = (program: Built) => program.notes.find(({ kind }) => kind === 'CARRIED')?.text

  it('starts over under another plan, whose standard sets are different', () => {
    const arms = { plan: 'BIGGER_ARMS' } as const
    expect(build({ CHEST: -2 }, arms)).toEqual(build({}, arms))
    expect(build({ CHEST: -2 }, arms, arms).carried).toEqual({ CHEST: -2 })
  })

  it('changes nothing, and says nothing, when nothing was carried', () => {
    expect(build({})).toEqual(build(null))
  })

  it('adds and cuts accessory sets, and says so', () => {
    const standard = build(null)
    const program = build({ BICEPS: 2, HAMSTRINGS: -2 })

    expect(setsOf(program, 'BICEPS')).toBe(setsOf(standard, 'BICEPS') + 2)
    expect(setsOf(program, 'HAMSTRINGS')).toBe(setsOf(standard, 'HAMSTRINGS') - 2)
    expect(setsOf(program, 'HAMSTRINGS', true)).toBe(setsOf(standard, 'HAMSTRINGS', true))
    expect(program.carried).toEqual({ BICEPS: 2, HAMSTRINGS: -2 })
    expect(note(program)).toBe(
      'From your effort answers: 2 more weekly sets for biceps, 2 fewer for hamstrings.',
    )
  })

  it('does not call a muscle short for a cut the user asked for', () => {
    const cut = Object.fromEntries(
      [...weeklyTargets(DEFAULT_MUSCLE_BUDGETS, [], 'INTERMEDIATE').keys()].map((m) => [m, -4]),
    )
    const short = (program: Built) => program.ledger.shortfalls.map(({ muscle }) => muscle)
    expect(short(build(null))).toEqual(expect.arrayContaining(short(build(cut))))
  })

  it.each(
    ([2, 3, 4, 5, 6] as const).flatMap((daysPerWeek) =>
      ([45, 60, 90] as const).flatMap((sessionMinutes) =>
        [4, -4].map((sets) => ({ daysPerWeek, sessionMinutes, sets })),
      ),
    ),
  )('keeps every limit with $sets sets, $daysPerWeek x $sessionMinutes', ({ sets, ...week }) => {
    const all = Object.fromEntries(
      [...build(null).targets.keys()].map((muscle) => [muscle, sets]),
    ) as CarriedSets
    const standard = build(null, week)
    const program = build(all, week)

    for (const day of program.days) {
      expect(estimateSessionSeconds(day.slots)).toBeLessThanOrEqual(week.sessionMinutes * 60)
    }
    expect(program.days.map((day) => day.slots.length)).toEqual(
      standard.days.map((day) => day.slots.length),
    )
    for (const row of program.ledger.rows) {
      const was = standard.ledger.rows.find(({ muscle }) => muscle === row.muscle)!
      if (sets > 0) expect(row.total).toBeLessThanOrEqual(Math.max(was.total, row.ceiling))
      expect(Math.abs(program.carried[row.muscle] ?? 0)).toBeLessThanOrEqual(4)
      expect(setsOf(program, row.muscle) - setsOf(standard, row.muscle)).toBe(
        program.carried[row.muscle] ?? 0,
      )
    }
  })

  it('says when the sets did not fit, and carries on from what did', () => {
    const program = build({ BICEPS: 2 }, { sessionMinutes: 45 })
    expect(program.carried).toEqual({})
    expect(note(program)).toContain('They point to more biceps work, but it does not all fit')
  })

  it('starts again when the experience answer changes, or for a muscle whose priority does', () => {
    expect(build({ BICEPS: 2 }, {}, { experience: 'BEGINNER' }).carried).toEqual({})
    expect(build({ BICEPS: 2, CALVES: 2 }, {}, { priorityMuscles: ['BICEPS'] }).carried).toEqual({
      CALVES: 2,
    })
  })

  it('reads as a sentence', () => {
    expect(describeCarriedSets({ BACK: 2, QUADS: 2, CHEST: -1 })).toBe(
      '2 more weekly sets for back and quads, 1 fewer for chest',
    )
    expect(describeCarriedSets({ SIDE_DELT: 1 })).toBe('1 more weekly set for side delt')
  })
})
