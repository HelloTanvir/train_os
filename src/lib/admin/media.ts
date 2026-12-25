import 'server-only'
import { supabaseAdmin } from '@/lib/auth/supabase-admin'
import { db } from '@/lib/db/client'
import type { MediaKind } from '@/lib/validation/domain'

/** Created once in Supabase; public because demonstration clips are not secret. */
export const MEDIA_BUCKET = 'exercise-media'

/** A three-second loop has no business being larger than this. */
export const MAX_MEDIA_BYTES = 8 * 1024 * 1024

const KIND_BY_TYPE: Record<string, MediaKind> = {
  'image/gif': 'LOOP',
  'image/png': 'IMAGE',
  'image/jpeg': 'IMAGE',
  'image/webp': 'IMAGE',
  'video/mp4': 'VIDEO',
  'video/webm': 'VIDEO',
}

export function mediaKindFor(mimeType: string): MediaKind | null {
  return KIND_BY_TYPE[mimeType] ?? null
}

export function extensionFor(mimeType: string): string {
  return mimeType.split('/')[1] ?? 'bin'
}

/**
 * Uploads a clip and attaches it to an exercise slot.
 *
 * Replaces rather than duplicates: `@@unique([exerciseId, order])` keeps one row per slot, and
 * the file it used to point at is removed once the row has moved on. Every upload gets its own
 * path because files are cached for a year, so a replacement at the same address would go on
 * showing the old clip to everyone who had already seen it. Marks the exercise's media as admin-edited so the seed stops putting
 * the imported stock photograph back over it.
 */
export async function uploadExerciseMedia(input: {
  exerciseId: string
  slug: string
  order: number
  angle: string | null
  file: File
}): Promise<{ url: string }> {
  const kind = mediaKindFor(input.file.type)
  if (!kind) throw new Error(`Ledger does not take ${input.file.type || 'that kind of file'}.`)
  if (input.file.size > MAX_MEDIA_BYTES) {
    throw new Error(
      `That file is ${Math.round(input.file.size / 1024 / 1024)} MB. The limit is 8 MB.`,
    )
  }

  const path = `${input.slug}/${input.order}-${crypto.randomUUID()}.${extensionFor(input.file.type)}`
  const storage = supabaseAdmin().storage.from(MEDIA_BUCKET)

  const { error } = await storage.upload(path, input.file, {
    contentType: input.file.type,
    cacheControl: '31536000',
  })
  if (error) throw new Error(`Upload failed: ${error.message}`)

  const url = storage.getPublicUrl(path).data.publicUrl
  const replaced = await db().exerciseMedia.findUnique({
    where: { exerciseId_order: { exerciseId: input.exerciseId, order: input.order } },
    select: { storagePath: true },
  })

  await db().$transaction([
    db().exerciseMedia.upsert({
      where: { exerciseId_order: { exerciseId: input.exerciseId, order: input.order } },
      create: {
        exerciseId: input.exerciseId,
        order: input.order,
        storagePath: url,
        kind,
        angle: input.angle,
      },
      update: { storagePath: url, kind, angle: input.angle },
    }),
    db().exercise.update({
      where: { id: input.exerciseId },
      data: { editedFields: { push: 'media' }, editedAt: new Date() },
    }),
  ])

  if (replaced) await removeStoredFile(replaced.storagePath)

  return { url }
}

/** Only files this app put in the bucket are ours to remove; imported media lives on a CDN. */
async function removeStoredFile(url: string): Promise<void> {
  const path = url.split(`/${MEDIA_BUCKET}/`)[1]
  if (path) await supabaseAdmin().storage.from(MEDIA_BUCKET).remove([path])
}

/**
 * Removes one clip and records that the exercise's media is now the admin's.
 *
 * Marking it edited is the whole point: deleting an imported photograph without it left the
 * seed free to put the same photograph straight back on the next run, so a deliberate removal
 * silently undid itself.
 */
export async function deleteExerciseMedia(mediaId: string): Promise<void> {
  const media = await db().exerciseMedia.findUnique({
    where: { id: mediaId },
    select: {
      storagePath: true,
      exerciseId: true,
      exercise: { select: { slug: true, editedFields: true } },
    },
  })
  if (!media) return

  await db().$transaction([
    db().exerciseMedia.delete({ where: { id: mediaId } }),
    db().exercise.update({
      where: { id: media.exerciseId },
      data: {
        editedFields: [...new Set([...media.exercise.editedFields, 'media'])],
        editedAt: new Date(),
      },
    }),
  ])

  await removeStoredFile(media.storagePath)
}
