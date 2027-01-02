'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ledger/button'
import { readUnsentNote, saveNote } from '@/lib/session/notes'

/** The user's own words about a lift: seat height, grip, which bench. */
export function LiftNote({
  exerciseId,
  name,
  userId,
  saved,
}: {
  exerciseId: string
  name: string
  userId: string
  saved: string | null
}) {
  const [note, setNote] = useState(saved ?? '')
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // One written here with no signal is newer than what the page came with.
  useEffect(() => {
    let cancelled = false
    void readUnsentNote(userId, exerciseId).then((unsent) => {
      if (!cancelled && unsent !== undefined) setNote(unsent)
    })
    return () => {
      cancelled = true
    }
  }, [exerciseId, userId])

  const save = async () => {
    const text = (draft ?? '').trim()
    try {
      await saveNote({ userId, exerciseId, text })
      setNote(text)
      setDraft(null)
      setError(null)
    } catch {
      setError('Not saved. Check your signal and try again.')
    }
  }

  if (draft === null) {
    return (
      <button
        type="button"
        onClick={() => setDraft(note)}
        aria-label={note ? `Change your note on ${name}: ${note}` : `Add a note on ${name}`}
        className={`min-h-11 w-full text-left text-[12.5px] leading-[1.5] ${
          note ? 'bg-raise my-2 rounded-lg px-3 py-2.5 whitespace-pre-line' : 'text-dim underline'
        }`}
      >
        {note || 'Add a note'}
      </button>
    )
  }

  return (
    <div className="mb-3">
      <label className="text-dim text-[11.5px]">
        Your note on {name}
        <textarea
          autoFocus
          rows={2}
          maxLength={300}
          value={draft}
          placeholder="Seat 4, narrow grip"
          onChange={(event) => setDraft(event.target.value)}
          className="bg-raise border-line text-bone placeholder:text-faint mt-1.5 block w-full rounded-lg border px-3 py-2.5 text-base"
        />
      </label>
      <p className="text-warn mt-1 text-[12px] empty:hidden" role="alert">
        {error}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>
          Close
        </Button>
        <Button size="sm" onClick={() => void save()}>
          Save note
        </Button>
      </div>
    </div>
  )
}
