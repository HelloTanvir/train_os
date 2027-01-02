import { describe, expect, it } from 'vitest'
import { PROGRAMMABLE_EQUIPMENT } from '@/lib/validation/domain'
import { restForEffort } from '@/lib/training/rest'
import { fullCatalogue } from '@test/fixtures/catalogue'
import { effectiveDay } from './effective'
import { generateProgram } from './generate'
import {
  SHORT_DAY_MIN_SETS,
  SHORT_DAY_MINUTES,
  shortenDay,
  type ShortenableSlot,
} from './short-day'
import { estimateSessionMinutes } from './time'

const DAYS = ([2, 3, 4, 5, 6] as const).flatMap((daysPerWeek) =>
  ([45, 60, 90] as const).flatMap((sessionMinutes) =>
    generateProgram({
      constraints: {
        plan: 'BALANCED',
        daysPerWeek,
        sessionMinutes,
        availableEquipment: [...PROGRAMMABLE_EQUIPMENT],
        priorityMuscles: [],
        experience: 'INTERMEDIATE',
        supersets: true,
        trisets: false,
        dropSets: false,
        excludedExerciseIds: [],
      },
      catalogue: fullCatalogue(),
    }).days.map((day) => ({ ...day, label: `${daysPerWeek}d ${sessionMinutes}m ${day.name}` })),
  ),
)

type Day = (typeof DAYS)[number]

const slotsOf = (day: Day, weekIndex = 2): ShortenableSlot[] =>
  effectiveDay(day, weekIndex).slots.map((slot) => ({
    role: slot.role,
    restSeconds: slot.restSeconds,
    supersetGroup: slot.supersetGroup,
    isUnilateral: slot.exercise.isUnilateral,
    sets: slot.effectiveSets,
    done: 0,
  }))

const minutesOf = (slots: readonly ShortenableSlot[], sets: readonly number[]) =>
  estimateSessionMinutes(
    slots.map((slot, index) => ({
      ...slot,
      targetSets: sets[index] ?? 0,
      exercise: { isUnilateral: slot.isUnilateral },
    })),
  )

const main = (overrides: Partial<ShortenableSlot> = {}): ShortenableSlot => ({
  role: 'ANCHOR',
  restSeconds: 180,
  supersetGroup: null,
  isUnilateral: false,
  sets: 4,
  done: 0,
  ...overrides,
})
const small = (overrides: Partial<ShortenableSlot> = {}) =>
  main({ role: 'ISOLATION', restSeconds: 75, sets: 3, ...overrides })

describe('shortening a day', () => {
  it('fits every generated day into the time, without adding a set or losing the first main lift', () => {
    for (const day of DAYS) {
      const slots = slotsOf(day)
      for (const minutes of SHORT_DAY_MINUTES) {
        const sets = shortenDay(slots, minutes)
        expect({ day: day.label, minutes: minutesOf(slots, sets) <= minutes }).toEqual({
          day: day.label,
          minutes: true,
        })
        expect(sets.every((count, index) => count <= slots[index]!.sets)).toBe(true)
        expect(sets[slots.findIndex((slot) => slot.role === 'ANCHOR')]).toBeGreaterThan(0)
      }
    }
  })

  it('fits a hard week, when every rest is longer', () => {
    for (const day of DAYS) {
      const slots = slotsOf(day, 5).map((slot) => ({
        ...slot,
        restSeconds: restForEffort(slot.restSeconds, 1),
      }))
      for (const minutes of SHORT_DAY_MINUTES) {
        expect(minutesOf(slots, shortenDay(slots, minutes))).toBeLessThanOrEqual(minutes)
      }
    }
  })

  it('cuts every lift to two sets before it leaves one out', () => {
    for (const day of DAYS) {
      for (const minutes of SHORT_DAY_MINUTES) {
        const sets = shortenDay(slotsOf(day), minutes)
        if (sets.includes(0)) expect(Math.max(...sets)).toBeLessThanOrEqual(SHORT_DAY_MIN_SETS)
      }
    }
  })

  it('keeps several lifts at thirty minutes on a day with two main ones', () => {
    const days = DAYS.filter((day) => day.slots.filter(({ role }) => role === 'ANCHOR').length > 1)
    expect(days.length).toBeGreaterThan(0)
    for (const day of days) {
      const kept = shortenDay(slotsOf(day), 30).filter((sets) => sets > 0)
      expect(kept.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('changes nothing when the workout already fits', () => {
    expect(shortenDay([main(), small()], 40)).toEqual([4, 3])
  })

  it('takes sets from the longest lift, the later one on a tie', () => {
    // 5 minutes of warm-up, 15 of each main lift.
    expect(shortenDay([main(), main()], 32)).toEqual([4, 3])
    expect(shortenDay([main(), main()], 28)).toEqual([3, 3])
  })

  it('leaves out smaller lifts from the end, and the second main lift last', () => {
    const day = [main(), main(), main({ role: 'SECONDARY', restSeconds: 120 }), small(), small()]
    expect(shortenDay(day, 32)).toEqual([2, 2, 2, 2, 0])
    expect(shortenDay(day, 21)).toEqual([2, 2, 0, 0, 0])
    expect(shortenDay(day, 15)).toEqual([2, 0, 0, 0, 0])
  })

  it('never raises an easy week’s sets to two', () => {
    expect(shortenDay([main({ sets: 2 }), small({ sets: 1 }), small({ sets: 1 })], 15)).toEqual([
      2, 1, 0,
    ])
    for (const day of DAYS) {
      const slots = slotsOf(day, 6)
      const sets = shortenDay(slots, 20)
      expect(sets.every((count, index) => count <= slots[index]!.sets)).toBe(true)
    }
  })

  it('counts only what is left once the workout has started, and never touches what is done', () => {
    // Nothing left of the first lift, and no warm-up to come: 15 minutes of the second.
    expect(shortenDay([main({ done: 4 }), main()], 20)).toEqual([4, 4])
    expect(shortenDay([main({ done: 3 }), main()], 12)).toEqual([4, 2])
    expect(shortenDay([main({ done: 1 }), main({ done: 3 }), small()], 1)).toEqual([2, 3, 0])
  })

  it('keeps a pair taking turns, and one half can stay alone', () => {
    const pair = [small({ supersetGroup: 'a' }), small({ supersetGroup: 'a' })]
    expect(shortenDay([main(), ...pair], 23)).toEqual([2, 2, 2])
    expect(shortenDay([main(), ...pair], 17)).toEqual([2, 2, 0])
  })

  it('leaves its input alone', () => {
    const slots = [main(), small()]
    shortenDay(slots, 15)
    expect(slots).toEqual([main(), small()])
  })
})
