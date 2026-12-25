import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db/client'
import { deleteExerciseMedia, MEDIA_BUCKET, uploadExerciseMedia } from './media'

const hasDatabase = Boolean(process.env.DATABASE_URL)
const SLUG = 'ledger-integration-media'
const PUBLIC = `https://storage.test/public/${MEDIA_BUCKET}/`

/** The bucket. The database is the real one. */
const stored = new Set<string>()

vi.mock('@/lib/auth/supabase-admin', () => ({
  supabaseAdmin: () => ({
    storage: {
      from: () => ({
        upload: async (path: string) => (stored.add(path), { error: null }),
        getPublicUrl: (path: string) => ({ data: { publicUrl: `${PUBLIC}${path}` } }),
        remove: async (paths: string[]) => paths.forEach((path) => stored.delete(path)),
      }),
    },
  }),
}))

describe.skipIf(!hasDatabase)('exercise media', () => {
  let exerciseId = ''

  const upload = (type: string) =>
    uploadExerciseMedia({
      exerciseId,
      slug: SLUG,
      order: 0,
      angle: null,
      file: new File(['clip'], 'clip', { type }),
    })
  const rows = () => db().exerciseMedia.findMany({ where: { exerciseId } })

  beforeAll(async () => {
    await db().exercise.deleteMany({ where: { slug: SLUG } })
    const template = await db().exercise.findFirstOrThrow({
      where: { slug: 'barbell-back-squat' },
      omit: { id: true, createdAt: true, updatedAt: true },
    })
    const exercise = await db().exercise.create({
      data: { ...template, slug: SLUG, name: SLUG, status: 'DRAFT', isProgrammable: false },
    })
    exerciseId = exercise.id
  })

  beforeEach(async () => {
    stored.clear()
    await db().exerciseMedia.deleteMany({ where: { exerciseId } })
  })

  afterAll(async () => {
    await db().exercise.deleteMany({ where: { slug: SLUG } })
  })

  it('gives a replacement a new address, so nobody is shown the cached old clip', async () => {
    const first = await upload('image/png')
    const second = await upload('image/png')
    expect(second.url).not.toBe(first.url)
  })

  it('leaves one file and one row when a slot is replaced, whatever the format', async () => {
    await upload('image/png')
    const { url } = await upload('video/mp4')

    expect([...stored].map((path) => PUBLIC + path)).toEqual([url])
    expect(await rows()).toMatchObject([{ storagePath: url, kind: 'VIDEO' }])
  })

  it('removes the file along with the row', async () => {
    await upload('image/png')
    const [row] = await rows()
    await deleteExerciseMedia(row!.id)

    expect(stored.size).toBe(0)
    expect(await rows()).toEqual([])
  })
})
