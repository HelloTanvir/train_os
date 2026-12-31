import { describe, expect, it } from 'vitest'
import { db } from '@/lib/db/client'
import { bodyWeightSchema } from '@/lib/validation/body-weight'
import { liftsBodyWeight } from './body-weight'

describe('body weight', () => {
  it.skipIf(!process.env.DATABASE_URL)(
    'is counted for pull-ups and dips in the library',
    async () => {
      const lifts = await db().exercise.findMany({ select: { slug: true, name: true } })
      const counted = lifts.filter(({ slug }) => liftsBodyWeight(slug)).map(({ name }) => name)

      expect(counted).toHaveLength(6)
      for (const name of counted) expect(name).toMatch(/pull-?up|chin-up|dip/i)
    },
  )

  it('accepts a weight in kilograms or pounds, for a day that has come', () => {
    const today = new Date().toISOString().slice(0, 10)
    expect(bodyWeightSchema.safeParse({ date: today, weight: 72.4 }).success).toBe(true)
    expect(bodyWeightSchema.safeParse({ date: today, weight: 0 }).success).toBe(false)
    expect(bodyWeightSchema.safeParse({ date: today, weight: Number('7o') }).success).toBe(false)
    expect(bodyWeightSchema.safeParse({ date: '2999-01-01', weight: 72 }).success).toBe(false)
  })
})
