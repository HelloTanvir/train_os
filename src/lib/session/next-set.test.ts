import { describe, expect, it } from 'vitest'
import { nextSlot, restAfter, type RestedSlot, type SlotProgress } from './next-set'

const slot = (
  slotId: string,
  done: number,
  total: number,
  supersetGroup: string | null = null,
  restSeconds = 120,
): SlotProgress => ({
  slotId,
  supersetGroup,
  restSeconds,
  sets: Array.from({ length: total }, (_, index) => ({ done: index < done })),
})

const next = (slots: SlotProgress[], afterId?: string) => nextSlot(slots, afterId)?.slotId ?? null

describe('nextSlot', () => {
  it('opens on the first lift with a set left', () => {
    expect(next([slot('a', 0, 4), slot('b', 0, 3)])).toBe('a')
    expect(next([slot('a', 4, 4), slot('b', 1, 3)])).toBe('b')
  })

  it('finishes a lift before moving on', () => {
    expect(next([slot('a', 2, 4), slot('b', 0, 3)], 'a')).toBe('a')
    expect(next([slot('a', 4, 4), slot('b', 0, 3)], 'a')).toBe('b')
  })

  it('goes forward from a lift done out of order, and comes back for the one passed over', () => {
    expect(next([slot('a', 0, 4), slot('b', 3, 3), slot('c', 0, 3)], 'b')).toBe('c')
    expect(next([slot('a', 0, 4), slot('b', 3, 3), slot('c', 3, 3)], 'c')).toBe('a')
  })

  it('takes turns through a pair', () => {
    const at = (a: number, b: number, after: string) =>
      next([slot('a', a, 3, 'p'), slot('b', b, 3, 'p'), slot('c', 0, 3)], after)
    expect(at(1, 0, 'a')).toBe('b')
    expect(at(1, 1, 'b')).toBe('a')
    expect(at(3, 2, 'a')).toBe('b')
    expect(at(3, 3, 'b')).toBe('c')
  })

  it('finishes the longer half of an uneven pair before leaving it', () => {
    expect(next([slot('a', 2, 3, 'p'), slot('b', 2, 2, 'p'), slot('c', 0, 3)], 'b')).toBe('a')
  })

  it('takes turns through three, and through what is left when one is shorter', () => {
    const at = (a: number, b: number, c: number, after: string) =>
      next(
        [slot('a', a, 3, 't'), slot('b', b, 2, 't'), slot('c', c, 3, 't'), slot('d', 0, 3)],
        after,
      )
    expect(at(1, 0, 0, 'a')).toBe('b')
    expect(at(1, 1, 0, 'b')).toBe('c')
    expect(at(1, 1, 1, 'c')).toBe('a')
    expect(at(3, 2, 2, 'a')).toBe('c')
    expect(at(3, 2, 3, 'c')).toBe('d')
  })

  it('has nothing after the last set', () => {
    expect(next([slot('a', 4, 4), slot('b', 3, 3)], 'b')).toBeNull()
    expect(next([])).toBeNull()
  })
})

/** A lift of 8 reps or more, with a set done for each reps left given. */
const rested = (
  slotId: string,
  repsLeft: number[],
  total: number,
  { group = null as string | null, restSeconds = 120, reps = 8, dropsDone = 0 } = {},
): RestedSlot => ({
  slotId,
  supersetGroup: group,
  restSeconds,
  repRangeLow: 8,
  sets: Array.from({ length: total }, (_, index) => {
    const left = repsLeft[index]
    return left === undefined
      ? { done: false, reps: '', rir: '' }
      : { done: true, reps: String(reps), rir: String(left) }
  }),
  drops: Array.from({ length: dropsDone }, () => ({ done: true })),
})

const rest = (slots: RestedSlot[], from: string, to: string) => {
  const [done, after] = [from, to].map((id) => slots.find((entry) => entry.slotId === id))
  if (!done || !after) throw new Error('No such slot')
  return restAfter(slots, done, after, 45)
}

describe('restAfter', () => {
  it('rests as planned between the sets of one lift, and between lifts', () => {
    const slots = [rested('a', [2], 4, { restSeconds: 180 }), rested('b', [], 3)]
    expect(rest(slots, 'a', 'a')).toEqual({ seconds: 180 })
    expect(rest(slots, 'a', 'b')).toEqual({ seconds: 180 })
  })

  it('goes by the latest set, and says why', () => {
    const after = (repsLeft: number[]) => rest([rested('a', repsLeft, 5)], 'a', 'a')
    expect(after([3, 0])).toEqual({ seconds: 165, reason: 'Longer rest: 0 reps left' })
    expect(after([0, 1])).toEqual({ seconds: 135, reason: 'Longer rest: 1 rep left' })
    expect(after([0, 4])).toEqual({ seconds: 105, reason: 'Shorter rest: 4 reps left' })
    expect(after([0, 3])).toEqual({ seconds: 120 })
  })

  it('treats a set under its range as one to failure, whatever was tapped', () => {
    expect(rest([rested('a', [2], 3, { reps: 7 })], 'a', 'a')).toEqual({
      seconds: 165,
      reason: 'Longer rest: under 8 reps',
    })
  })

  it('treats a drop set as going to failure', () => {
    const slots = [rested('a', [2, 2], 2, { dropsDone: 1 }), rested('b', [], 3)]
    expect(rest(slots, 'a', 'b')).toEqual({ seconds: 165, reason: 'Longer rest: drop set' })
  })

  it('is short inside a round of a pair, however hard the set was', () => {
    const slots = [rested('a', [0], 3, { group: 'p' }), rested('b', [], 3, { group: 'p' })]
    expect(rest(slots, 'a', 'b')).toEqual({ seconds: 45 })
  })

  it('waits after a round for the lift that needs longest', () => {
    const round = (a: number, b: number) =>
      rest(
        [rested('a', [a], 3, { group: 'p' }), rested('b', [b], 3, { group: 'p', restSeconds: 90 })],
        'b',
        'a',
      )
    expect(round(2, 0)).toEqual({ seconds: 120 })
    expect(round(0, 2)).toEqual({ seconds: 165, reason: 'Longer rest: 0 reps left' })
  })

  it('is short until the third lift of a round of three', () => {
    const at = (...sets: [number[], number[], number[]]) =>
      (['a', 'b', 'c'] as const).map((id, index) =>
        rested(id, sets[index] ?? [], 3, { group: 't' }),
      )
    expect(rest(at([0], [], []), 'a', 'b').seconds).toBe(45)
    expect(rest(at([0], [2], []), 'b', 'c').seconds).toBe(45)
    expect(rest(at([0], [2], [2]), 'c', 'a').seconds).toBe(165)
  })

  it('ignores how hard the finished half of an uneven pair was', () => {
    const slots = [
      rested('a', [2, 2, 2], 4, { group: 'p' }),
      rested('b', [0, 0], 2, { group: 'p', restSeconds: 100 }),
    ]
    expect(rest(slots, 'a', 'a')).toEqual({ seconds: 120 })
  })
})
