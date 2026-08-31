import { describe, expect, it } from 'vitest'
import {
  mayWriteRelation,
  seedMayWrite,
  withoutEditedFields,
  type ExistingExercise,
} from './upsert'

const row = (overrides: Partial<ExistingExercise> = {}): ExistingExercise => ({
  id: 'e1',
  slug: 'barbell-bench-press',
  source: 'IMPORTED',
  editedFields: [],
  ...overrides,
})

describe('seedMayWrite', () => {
  it('writes a row that does not exist yet', () => {
    expect(seedMayWrite(undefined)).toBe(true)
  })

  it('refreshes rows it created itself', () => {
    expect(seedMayWrite(row({ source: 'IMPORTED' }))).toBe(true)
    expect(seedMayWrite(row({ source: 'CORE' }))).toBe(true)
  })

  it('leaves an admin’s own exercise alone entirely', () => {
    expect(seedMayWrite(row({ source: 'MANUAL' }))).toBe(false)
  })
})

describe('withoutEditedFields', () => {
  it('passes everything through when nothing has been edited', () => {
    expect(withoutEditedFields({ name: 'A', fatigueCost: 2 }, [])).toEqual({
      name: 'A',
      fatigueCost: 2,
    })
  })

  it('drops exactly the fields an admin changed', () => {
    expect(withoutEditedFields({ name: 'A', fatigueCost: 2 }, ['name'])).toEqual({ fatigueCost: 2 })
  })

  it('can end up writing nothing at all, which is correct', () => {
    expect(withoutEditedFields({ name: 'A' }, ['name'])).toEqual({})
  })
})

describe('mayWriteRelation', () => {
  it('writes a guide the admin has not touched', () => {
    expect(mayWriteRelation(row(), 'guide')).toBe(true)
  })

  it('leaves a hand-edited guide alone', () => {
    expect(mayWriteRelation(row({ editedFields: ['guide'] }), 'guide')).toBe(false)
  })

  it('treats uploaded media as the admin’s, not the seed’s', () => {
    expect(mayWriteRelation(row({ editedFields: ['media'] }), 'media')).toBe(false)
    expect(mayWriteRelation(row({ editedFields: ['media'] }), 'guide')).toBe(true)
  })
})
