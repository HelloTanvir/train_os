import { describe, expect, it } from 'vitest'
import { exerciseFormSchema } from './admin'

const form = {
  slug: 'a-lift',
  name: 'A lift',
  movementPattern: 'SQUAT',
  primaryMuscle: 'QUADS',
  equipment: 'MACHINE',
  fatigueCost: '2',
  kneeLoad: '3',
  hipLoad: '',
  lowerBackLoad: '',
  shoulderLoad: '',
  elbowLoad: '',
  wristLoad: null,
  defaultRepLow: '8',
  defaultRepHigh: '12',
  status: 'DRAFT',
}

describe('exerciseFormSchema', () => {
  it('reads a blank joint load as unscored, not as zero', () => {
    expect(exerciseFormSchema.parse(form)).toMatchObject({
      kneeLoad: 3,
      hipLoad: null,
      wristLoad: null,
    })
  })

  it.each(['0', '4', '1.5'])('refuses a joint load of %s', (kneeLoad) => {
    expect(exerciseFormSchema.safeParse({ ...form, kneeLoad }).success).toBe(false)
  })
})
