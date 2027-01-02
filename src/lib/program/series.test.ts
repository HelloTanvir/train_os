import { describe, expect, it } from 'vitest'
import { groupSeries } from './series'

const day = (...groups: (string | null)[]) => groups.map((supersetGroup) => ({ supersetGroup }))
const marks = (...groups: (string | null)[]) =>
  groupSeries(day(...groups)).map(({ name, lifts }) => [name, ...lifts.map(({ mark }) => mark)])

describe('groupSeries', () => {
  it('gives every lift by itself a letter of its own', () => {
    expect(marks(null, null)).toEqual([
      [null, 'A'],
      [null, 'B'],
    ])
  })

  it('joins two lifts as a superset and three as a triset', () => {
    expect(marks(null, 'p', 'p', null, 'q', 'q', 'q')).toEqual([
      [null, 'A'],
      ['Superset', 'B1', 'B2'],
      [null, 'C'],
      ['Triset', 'D1', 'D2', 'D3'],
    ])
  })

  it('keeps two groups in a row apart', () => {
    expect(marks('p', 'p', 'q', 'q')).toEqual([
      ['Superset', 'A1', 'A2'],
      ['Superset', 'B1', 'B2'],
    ])
  })

  it('treats the last lift of a group as a lift by itself', () => {
    expect(marks('p', null)).toEqual([
      [null, 'A'],
      [null, 'B'],
    ])
  })

  it('keeps the lifts and their order, and has nothing for an empty day', () => {
    const slots = day(null, 'p', 'p')
    expect(groupSeries(slots).flatMap(({ lifts }) => lifts.map(({ slot }) => slot))).toEqual(slots)
    expect(groupSeries([])).toEqual([])
  })
})
