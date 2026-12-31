'use client'

/* eslint-disable @next/next/no-img-element -- see components/library/demonstration.tsx */

import { useActionState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ledger/button'
import { Card, CardLabel } from '@/components/ledger/card'
import { FieldLabel, TextInput } from '@/components/ledger/field'
import { isDrawing } from '@/lib/demonstrations/path'
import { deleteMediaAction, uploadMediaAction, type AdminResult } from '@/lib/admin/actions'

const INITIAL: AdminResult = { error: null }

/**
 * Tutorial media, one slot at a time.
 *
 * The slot number is the identity: uploading to slot 0 twice replaces the file rather than
 * leaving two, which is what §9 asks for and what the unique constraint on
 * (exerciseId, order) enforces underneath.
 */
export function MediaManager({
  exerciseId,
  media,
}: {
  exerciseId: string
  media: { id: string; url: string; kind: string; angle: string | null; order: number }[]
}) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState(uploadMediaAction, INITIAL)
  const [removing, startRemoving] = useTransition()

  // The first upload takes the place of Ledger's own drawing, which only stands in for one.
  const nextSlot = media.every((item) => isDrawing(item.url))
    ? 0
    : Math.max(...media.map((item) => item.order)) + 1

  return (
    <Card>
      <CardLabel>Media</CardLabel>

      {media.length === 0 ? (
        <p className="text-dim mt-1.5 text-[12.5px] leading-[1.55]">
          Nothing attached yet. A three-second loop from the side and the front is worth more than a
          paragraph of description.
        </p>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {media.map((item) => (
            <figure key={item.id} className="border-line overflow-hidden rounded-lg border">
              {item.kind === 'VIDEO' ? (
                <video
                  src={item.url}
                  controls
                  muted
                  playsInline
                  className="aspect-[16/10] w-full"
                />
              ) : (
                <img
                  src={item.url}
                  alt={item.angle ?? `Slot ${item.order}`}
                  loading="lazy"
                  className="aspect-[16/10] w-full object-cover"
                />
              )}
              <figcaption className="flex items-center justify-between gap-2 p-2">
                <span className="text-faint text-[10px]">
                  #{item.order} {item.angle ? `· ${item.angle}` : ''}
                </span>
                <button
                  type="button"
                  disabled={removing}
                  onClick={() =>
                    startRemoving(async () => {
                      await deleteMediaAction(item.id)
                      router.refresh()
                    })
                  }
                  className="text-warn text-[10px] disabled:opacity-50"
                >
                  Remove
                </button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      <form action={formAction} className="mt-4">
        <input type="hidden" name="exerciseId" value={exerciseId} />

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <FieldLabel htmlFor="file">MP4, WebM, GIF, JPEG, PNG or WebP — under 8 MB</FieldLabel>
            <input
              id="file"
              name="file"
              type="file"
              accept="video/mp4,video/webm,image/gif,image/jpeg,image/png,image/webp"
              className="bg-raise border-line text-dim file:text-bone w-full rounded-lg border px-3 py-2.5 text-[12px] file:mr-3 file:border-0 file:bg-transparent"
            />
          </div>
          <div>
            <FieldLabel htmlFor="angle">Angle</FieldLabel>
            <TextInput id="angle" name="angle" placeholder="side" />
          </div>
        </div>

        <div className="mt-3">
          <FieldLabel htmlFor="order">
            Slot — uploading to an existing slot replaces what is there
          </FieldLabel>
          <TextInput id="order" name="order" type="number" min={0} defaultValue={nextSlot} />
        </div>

        <p className="text-warn my-2 min-h-[16px] text-[11.5px]" role="status" aria-live="polite">
          {state.error}
        </p>

        <Button type="submit" disabled={pending}>
          {pending ? 'Uploading' : 'Upload'}
        </Button>
      </form>
    </Card>
  )
}
