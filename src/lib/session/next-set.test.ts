import { describe, expect, it } from 'vitest'
import { nextSlot, restAfter, type SlotProgress } from './next-set'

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

describe('restAfter', () => {
  const rest = (slots: [SlotProgress, SlotProgress], from: 0 | 1, to: 0 | 1) =>
    restAfter(slots, slots[from], slots[to], 45)

  it('rests in full between the sets of one lift, and between lifts', () => {
    const slots: [SlotProgress, SlotProgress] = [slot('a', 1, 4, null, 180), slot('b', 0, 3)]
    expect(rest(slots, 0, 0)).toBe(180)
    expect(rest(slots, 0, 1)).toBe(180)
  })

  it('is short inside a round of a pair and full after it', () => {
    expect(rest([slot('a', 1, 3, 'p', 120), slot('b', 0, 3, 'p', 75)], 0, 1)).toBe(45)
    expect(rest([slot('a', 1, 3, 'p', 120), slot('b', 1, 3, 'p', 75)], 1, 0)).toBe(120)
  })

  it('is short until the third lift of a round of three', () => {
    const at = (a: number, b: number, c: number) => [
      slot('a', a, 3, 't', 120),
      slot('b', b, 3, 't', 75),
      slot('c', c, 3, 't', 60),
    ]
    const restIn = (slots: SlotProgress[], from: string, to: string) => {
      const [done, after] = [from, to].map((id) => slots.find((entry) => entry.slotId === id))
      return done && after && restAfter(slots, done, after, 45)
    }
    expect(restIn(at(1, 0, 0), 'a', 'b')).toBe(45)
    expect(restIn(at(1, 1, 0), 'b', 'c')).toBe(45)
    expect(restIn(at(1, 1, 1), 'c', 'a')).toBe(120)
  })

  it('is full between the sets left over in an uneven pair', () => {
    expect(rest([slot('a', 3, 4, 'p', 120), slot('b', 2, 2, 'p', 75)], 0, 0)).toBe(120)
  })
})
