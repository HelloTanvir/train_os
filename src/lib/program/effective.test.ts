import { describe, expect, it } from 'vitest'
import { composeWeek } from './compose'
import { effectiveDay, effectiveSetCount } from './effective'
import { SPLIT_BY_DAYS } from './templates'
import { fullCatalogue, selectionOptions } from '@test/fixtures/catalogue'

const day = () => {
  const { days } = composeWeek(SPLIT_BY_DAYS[6].days, fullCatalogue(), selectionOptions())
  const legsB = days.find((entry) => entry.key === 'legsB')
  if (!legsB) throw new Error('expected a legs day')
  return legsB
}

describe('effectiveDay', () => {
  it('leaves a working week exactly as planned', () => {
    const planned = day()
    const effective = effectiveDay(planned, 3)

    expect(effective.isDeload).toBe(false)
    expect(effective.slots.map((slot) => slot.effectiveSets)).toEqual(
      planned.slots.map((slot) => slot.targetSets),
    )
  })

  /**
   * §7.8's deload is volume roughly halved with the loads left alone. The engine had the
   * function and nothing called it, so the deload week asked for exactly as much work as the
   * hardest week of the block.
   */
  it('roughly halves the volume on the deload week', () => {
    const planned = day()
    const normal = effectiveSetCount(effectiveDay(planned, 5))
    const deload = effectiveSetCount(effectiveDay(planned, 6))

    expect(deload).toBeLessThan(normal)
    expect(deload).toBeGreaterThanOrEqual(Math.floor(normal / 2))
    expect(deload).toBeLessThanOrEqual(Math.ceil(normal / 2) + planned.slots.length)
  })

  it('never deloads a slot out of existence', () => {
    const effective = effectiveDay(day(), 6)
    expect(effective.slots.every((slot) => slot.effectiveSets >= 1)).toBe(true)
  })

  it('applies an autoregulation adjustment on a working week', () => {
    const planned = day()
    const before = effectiveSetCount(effectiveDay(planned, 3))
    const after = effectiveSetCount(effectiveDay(planned, 3, new Map([['QUADS', 2]])))

    expect(after).toBe(before + 2)
  })

  it('keeps all three numbers so the change is explainable', () => {
    const effective = effectiveDay(day(), 3, new Map([['QUADS', 2]]))
    const changed = effective.slots.find((slot) => slot.targetSets !== slot.plannedSets)

    expect(changed).toBeDefined()
    expect(changed?.effectiveSets).toBe(changed?.targetSets)
  })

  /**
   * Adjust first, then halve. The other order would let a +2 adjustment cancel most of the
   * deload out, which is the opposite of what a deload is for.
   */
  it('does not let an adjustment undo the deload', () => {
    const planned = day()
    const plainDeload = effectiveSetCount(effectiveDay(planned, 6))
    const boostedDeload = effectiveSetCount(effectiveDay(planned, 6, new Map([['QUADS', 2]])))
    const normalWeek = effectiveSetCount(effectiveDay(planned, 5))

    expect(boostedDeload).toBeLessThan(normalWeek)
    expect(boostedDeload - plainDeload).toBeLessThanOrEqual(1)
  })

  it('reports the week its numbers belong to', () => {
    expect(effectiveDay(day(), 6)).toMatchObject({
      weekIndex: 6,
      isDeload: true,
      rirLabel: 'Deload',
    })
    expect(effectiveDay(day(), 1)).toMatchObject({
      weekIndex: 1,
      isDeload: false,
      rirLabel: '3 RIR',
    })
  })
})
