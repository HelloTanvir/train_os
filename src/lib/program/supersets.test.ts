import { describe, expect, it } from 'vitest'
import { fullCatalogue } from '@test/fixtures/catalogue'
import type { Equipment, MovementPattern, Muscle, SlotRole } from '@/lib/validation/domain'
import { constraintsSchema, type Constraints } from './constraints'
import { DEFAULT_CONSTRAINTS } from './defaults'
import { generateProgram } from './generate'
import { canPair, canTriset, isTriset, pairSupersets, type PairableSlot } from './supersets'
import { estimateSessionSeconds } from './time'

const generate = (overrides: Partial<Constraints> = {}) =>
  generateProgram({
    constraints: { ...DEFAULT_CONSTRAINTS, sessionMinutes: 90, trisets: true, ...overrides },
    catalogue: fullCatalogue(),
  })
const trisetsIn = (overrides?: Partial<Constraints>) =>
  generate(overrides).days.flatMap((day) => day.slots.filter(isTriset))

const [template] = fullCatalogue()
const slot = (
  movementPattern: MovementPattern,
  primaryMuscle: Muscle,
  equipment: Equipment = 'DUMBBELL',
  role: SlotRole = 'ISOLATION',
): PairableSlot => ({
  role,
  supersetGroup: null,
  exercise: { ...template!, movementPattern, primaryMuscle, secondaryMuscles: [], equipment },
})
const calf = () => slot('CALF', 'CALVES')
const abs = () => slot('ABS', 'ABS', 'CABLE')
const raise = () => slot('LATERAL_RAISE', 'SIDE_DELT')
const curl = () => slot('CURL', 'BICEPS')
const WANTED = { supersets: true, trisets: true, experience: 'INTERMEDIATE' } as const
const groupsOf = (slots: PairableSlot[], choice: Parameters<typeof pairSupersets>[1] = WANTED) =>
  pairSupersets(slots, choice).map((entry) => entry.supersetGroup)

describe('which three lifts make a triset', () => {
  it('takes three small lifts for different muscles', () => {
    expect(canTriset([calf(), abs(), raise()])).toBe(true)
  })

  it('refuses a muscle trained twice, even by the first and the last', () => {
    expect(canTriset([curl(), abs(), slot('CURL_STRETCH', 'BICEPS')])).toBe(false)
  })

  it('refuses anything but the smallest lifts', () => {
    expect(canTriset([slot('CALF', 'CALVES', 'DUMBBELL', 'SECONDARY'), abs(), raise()])).toBe(false)
    expect(canTriset([slot('CALF', 'CALVES', 'DUMBBELL', 'ANCHOR'), abs(), raise()])).toBe(false)
  })

  it('refuses a second station somebody else can take', () => {
    expect(canTriset([slot('CALF', 'CALVES', 'MACHINE'), abs(), raise()])).toBe(false)
  })

  it('needs three', () => {
    expect(canTriset([calf(), abs()])).toBe(false)
  })
})

describe('placing them', () => {
  it('joins three, and then what is left as a superset', () => {
    const [a, b, c, d, e] = groupsOf([
      calf(),
      abs(),
      raise(),
      curl(),
      slot('TRICEPS_PRESS', 'TRICEPS'),
    ])
    expect([b, c]).toEqual([a, a])
    expect(a).not.toBeNull()
    expect(d).toBe(e)
    expect(d).not.toBe(a)
  })

  it('leaves a fourth lift by itself rather than making four', () => {
    expect(groupsOf([calf(), abs(), raise(), curl()])[3]).toBeNull()
  })

  it.each([
    ['not asked for', { ...WANTED, trisets: false }],
    ['new to lifting', { ...WANTED, experience: 'BEGINNER' as const }],
  ])('makes only supersets when %s', (_, choice) => {
    const [a, b, c] = groupsOf([calf(), abs(), raise()], choice)
    expect(a).toBe(b)
    expect(c).toBeNull()
  })

  it('makes nothing when supersets are off', () => {
    expect(groupsOf([calf(), abs(), raise()], { ...WANTED, supersets: false })).toEqual([
      null,
      null,
      null,
    ])
  })
})

it('counts a round of three as three sets, two changes and one rest', () => {
  const timed = (supersetGroup: string | null, targetSets = 3) => ({
    targetSets,
    restSeconds: 75,
    supersetGroup,
    exercise: { isUnilateral: false },
  })
  const nothing = estimateSessionSeconds([timed(null, 0)])
  const round = 3 * 45 + 2 * 45 + 75
  const three = [timed('a'), timed('a'), timed('a')]
  expect(estimateSessionSeconds(three) - nothing).toBe(3 * round)

  const uneven = [timed('a'), timed('a'), timed('a', 2)]
  expect(estimateSessionSeconds(uneven) - nothing).toBe(3 * round - 90)
})

describe('a whole plan with trisets', () => {
  it('has some when asked, and none unless asked', () => {
    expect(trisetsIn().length).toBeGreaterThan(0)
    expect(trisetsIn({ trisets: false })).toEqual([])
    expect(trisetsIn({ supersets: false })).toEqual([])
    expect(trisetsIn({ experience: 'BEGINNER' })).toEqual([])
  })

  it.each([45, 60, 90] as const)('stays inside %i minutes and loses no lift', (sessionMinutes) => {
    for (const experience of ['INTERMEDIATE', 'ADVANCED'] as const) {
      for (const daysPerWeek of [2, 3, 4, 5, 6] as const) {
        const limits = { sessionMinutes, experience, daysPerWeek }
        const { days } = generate(limits)
        const without = generate({ ...limits, trisets: false }).days
        days.forEach((day, index) => {
          expect(estimateSessionSeconds(day.slots)).toBeLessThanOrEqual(sessionMinutes * 60)
          expect(day.slots.length).toBeGreaterThanOrEqual(without[index]!.slots.length)

          const groups = Map.groupBy(day.slots.filter(isTriset), (entry) => entry.supersetGroup)
          for (const [first, second, third, ...more] of groups.values()) {
            expect(more).toEqual([])
            const free = [first!, second!, third!].map((s) => ({ ...s, supersetGroup: null }))
            expect(canPair(free[0]!, free[2]!)).toBe(true)
            expect(third!.order - first!.order).toBe(2)
          }
        })
      }
    }
  })

  it('says so when no workout has three that go together', () => {
    const only = { availableEquipment: ['BARBELL' as const] }
    expect(trisetsIn(only)).toEqual([])
    const notes = (overrides: Partial<Constraints>) =>
      generate({ ...only, ...overrides }).notes.filter((note) => note.text.startsWith('No trisets'))
    expect(notes({})).toHaveLength(1)
    expect(notes({ trisets: false })).toEqual([])
  })

  it('reads a plan from before the choice as not having them', () => {
    expect(constraintsSchema.parse({ ...DEFAULT_CONSTRAINTS, trisets: undefined }).trisets).toBe(
      false,
    )
  })
})
