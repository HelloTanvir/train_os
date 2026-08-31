import { describe, expect, it } from 'vitest'
import {
  dedupeKey,
  normaliseEquipment,
  normaliseMuscles,
  normaliseName,
  slugify,
} from './normalise'

describe('normaliseEquipment', () => {
  it('treats an EZ curl bar as a barbell', () => {
    expect(normaliseEquipment('e-z curl bar')).toBe('BARBELL')
  })

  it('maps their bodyweight label onto ours', () => {
    expect(normaliseEquipment('body only')).toBe('BODYWEIGHT')
  })

  it('sends anything unprogrammable to OTHER rather than guessing', () => {
    expect(normaliseEquipment('foam roll')).toBe('OTHER')
    expect(normaliseEquipment('exercise ball')).toBe('OTHER')
    expect(normaliseEquipment(null)).toBe('OTHER')
    expect(normaliseEquipment('something new they added')).toBe('OTHER')
  })
})

describe('normaliseMuscles', () => {
  it('collapses lats and middle back into one muscle without counting it twice', () => {
    expect(normaliseMuscles(['lats', 'middle back'])).toEqual(['BACK'])
  })

  it('keeps the lower back separate from the back', () => {
    expect(normaliseMuscles(['lats', 'lower back'])).toEqual(['BACK', 'LOWER_BACK'])
  })

  it('defaults their single shoulder muscle to the front delt', () => {
    expect(normaliseMuscles(['shoulders'])).toEqual(['FRONT_DELT'])
  })

  it('drops a muscle it does not recognise instead of inventing one', () => {
    expect(normaliseMuscles(['chest', 'gizzard'])).toEqual(['CHEST'])
  })
})

describe('normaliseName', () => {
  it('reduces a name to bare words', () => {
    expect(normaliseName('Barbell Bench Press - Medium Grip')).toBe(
      'barbell bench press medium grip',
    )
  })

  it('is stable across punctuation and spacing', () => {
    expect(normaliseName('Dips – Triceps  Version')).toBe(normaliseName('dips triceps version'))
  })
})

describe('dedupeKey', () => {
  it('keeps genuinely different equipment apart', () => {
    expect(dedupeKey('Bent Over Row', 'BARBELL')).not.toBe(dedupeKey('Bent Over Row', 'DUMBBELL'))
  })

  it('collapses the same lift written differently', () => {
    expect(dedupeKey('Romanian Deadlift', 'BARBELL')).toBe(
      dedupeKey('romanian  deadlift', 'BARBELL'),
    )
  })
})

describe('slugify', () => {
  it('produces a url-safe slug', () => {
    expect(slugify('Barbell Bench Press - Medium Grip')).toBe('barbell-bench-press-medium-grip')
  })
})
