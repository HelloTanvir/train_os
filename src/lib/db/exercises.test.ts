import { describe, expect, it } from 'vitest'
import { LIBRARY_PAGE_SIZE, parseLibrarySearch } from '@/lib/validation/library'
import { demonstrationUrl } from '@/lib/demonstrations'
import { findExerciseDetail, listLibrary } from './exercises'

const hasDatabase = Boolean(process.env.DATABASE_URL)
const search = (params: Record<string, string> = {}) => parseLibrarySearch(params)

describe.skipIf(!hasDatabase)('listLibrary', () => {
  it('pages rather than returning the whole table', async () => {
    const page = await listLibrary(search())
    expect(page.rows).toHaveLength(LIBRARY_PAGE_SIZE)
    expect(page.total).toBeGreaterThan(800)
    expect(page.pageCount).toBeGreaterThan(20)
  })

  it('returns a different page of rows for page two', async () => {
    const [first, second] = await Promise.all([
      listLibrary(search()),
      listLibrary(search({ page: '2' })),
    ])
    expect(first.rows[0]?.id).not.toBe(second.rows[0]?.id)
  })

  it('searches by name, case-insensitively', async () => {
    const page = await listLibrary(search({ q: 'romanian' }))
    expect(page.total).toBeGreaterThan(0)
    expect(page.rows.every((row) => row.name.toLowerCase().includes('romanian'))).toBe(true)
  })

  it('matches a muscle whether it is the target or an assister', async () => {
    const page = await listLibrary(search({ muscle: 'TRICEPS' }))
    expect(page.total).toBeGreaterThan(0)
  })

  it('filters by equipment', async () => {
    const page = await listLibrary(search({ equipment: 'CABLE' }))
    expect(page.rows.every((row) => row.equipment === 'CABLE')).toBe(true)
  })

  it('combines filters instead of replacing them', async () => {
    const combined = await listLibrary(search({ muscle: 'CHEST', equipment: 'DUMBBELL' }))
    const muscleOnly = await listLibrary(search({ muscle: 'CHEST' }))
    expect(combined.total).toBeLessThan(muscleOnly.total)
  })

  it('shrugs off a hand-mangled query string rather than erroring', async () => {
    const page = await listLibrary(search({ muscle: 'SPLEEN', page: 'banana' }))
    expect(page.page).toBe(1)
    expect(page.rows.length).toBeGreaterThan(0)
  })

  it('flags which rows have the full treatment', async () => {
    const page = await listLibrary(search({ q: 'deadlift' }))
    expect(page.rows.some((row) => row.hasFullGuide)).toBe(true)
  })
})

describe.skipIf(!hasDatabase)('findExerciseDetail', () => {
  it('returns the full guide for a canonical lift', async () => {
    const exercise = await findExerciseDetail('conventional-deadlift')

    expect(exercise?.guide?.depth).toBe('FULL')
    expect(exercise?.guide?.content.steps.length).toBeGreaterThanOrEqual(5)
    expect(exercise?.guide?.content.cues.length).toBeGreaterThanOrEqual(4)
    expect(exercise?.guide?.content.commonMistakes.length).toBeGreaterThanOrEqual(2)
  })

  it('returns cues and no empty sections for a tier-two lift', async () => {
    const exercise = await findExerciseDetail('nordic-hamstring-curl')

    expect(exercise?.guide?.depth).toBe('CUES_ONLY')
    expect(exercise?.guide?.content.cues.length).toBeGreaterThan(0)
    expect(exercise?.guide?.content.steps).toEqual([])
    expect(exercise?.guide?.content.commonMistakes).toEqual([])
  })

  it('returns imported instructions with no invented cues', async () => {
    const exercise = await findExerciseDetail('barbell-full-squat')

    expect(exercise?.guide?.depth).toBe('IMPORTED')
    expect(exercise?.guide?.content.steps.length).toBeGreaterThan(0)
    expect(exercise?.guide?.content.cues).toEqual([])
  })

  it('shows the drawing of an imported lift before its photos', async () => {
    const exercise = await findExerciseDetail('barbell-full-squat')
    expect(exercise?.media).toMatchObject([
      { kind: 'LOOP', url: demonstrationUrl('barbell-full-squat') },
      { kind: 'IMAGE', url: expect.stringMatching(/^https:\/\//) as string },
      { kind: 'IMAGE', url: expect.stringMatching(/^https:\/\//) as string },
    ])
  })

  it('shows Ledger’s own drawing of a hand-written lift', async () => {
    const exercise = await findExerciseDetail('conventional-deadlift')
    expect(exercise?.media).toMatchObject([
      { kind: 'LOOP', url: demonstrationUrl('conventional-deadlift') },
    ])
  })

  it('is null for something that does not exist', async () => {
    expect(await findExerciseDetail('no-such-lift')).toBeNull()
  })
})
