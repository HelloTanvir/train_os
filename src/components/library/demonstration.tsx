'use client'

import { useState } from 'react'
import type { ExerciseMediaView } from '@/lib/db/exercises'
import { isDrawing } from '@/lib/demonstrations/path'
import { cn } from '@/lib/utils'

/**
 * One photo, clip or drawing of an exercise.
 *
 * Imported photos come from a public-domain CDN. Routing them through next/image would mean a
 * remote-pattern entry per host and the optimiser re-encoding seventeen hundred stock photographs,
 * for no benefit over a lazily loaded <img> with a fixed aspect ratio. Supabase Storage already
 * serves uploads at the right size, and Ledger's own drawings are vectors.
 */
export function Demonstration({
  media,
  alt,
  className,
}: {
  media: ExerciseMediaView
  alt: string
  className?: string
}) {
  const [missing, setMissing] = useState(false)
  const look = cn('border-line bg-raise aspect-[16/10] w-full rounded-lg border', className)

  // Photos and uploads are not kept on the phone, so with no signal there is nothing to show.
  if (missing) return null

  if (media.kind === 'VIDEO') {
    return (
      <video
        src={media.url}
        aria-label={alt}
        controls
        loop
        muted
        playsInline
        preload="metadata"
        className={look}
        onError={() => setMissing(true)}
      />
    )
  }

  return (
    <picture>
      {isDrawing(media.url) && (
        <source media="(prefers-reduced-motion: reduce)" srcSet={`${media.url}#still`} />
      )}
      <img
        src={media.url}
        alt={alt}
        loading="lazy"
        className={cn(look, 'object-cover')}
        onError={() => setMissing(true)}
      />
    </picture>
  )
}
