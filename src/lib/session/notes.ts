import { get, update } from 'idb-keyval'
import { z } from 'zod'
import { saveLiftNoteAction } from '@/lib/program/lift-actions'

/**
 * Notes written on this phone that the server does not have yet. They are typed standing at a
 * machine, which is where the signal is worst.
 */
const NOTES = 'ledger:notes'

const noteSchema = z.object({ userId: z.string(), exerciseId: z.string(), text: z.string() })
type Note = z.infer<typeof noteSchema>

function parse(stored: unknown): Note[] {
  return z.array(noteSchema).safeParse(stored).data ?? []
}

const isFor = (note: Note) => (other: Note) =>
  other.userId === note.userId && other.exerciseId === note.exerciseId

/** Keeps a note, then tries to send it. Rejects when neither the phone nor the server took it. */
export async function saveNote(note: Note): Promise<void> {
  const kept = await update(NOTES, (stored) => [
    ...parse(stored).filter((other) => !isFor(note)(other)),
    note,
  ]).then(
    () => true,
    () => false,
  )
  const send = saveLiftNoteAction(note.exerciseId, note.text)
  if (!kept) return send
  // Not waited for: with no signal it can hang, and the note is safe.
  void send.then(() => forget(note)).catch(() => undefined)
}

export async function readUnsentNote(
  userId: string,
  exerciseId: string,
): Promise<string | undefined> {
  const notes = parse(await get(NOTES).catch(() => undefined))
  return notes.find(isFor({ userId, exerciseId, text: '' }))?.text
}

export async function sendNotes(userId: string): Promise<void> {
  const notes = parse(await get(NOTES).catch(() => undefined))
  for (const note of notes.filter((entry) => entry.userId === userId)) {
    await saveLiftNoteAction(note.exerciseId, note.text)
    await forget(note)
  }
}

/** Unless it has been changed again since it was sent. */
async function forget(sent: Note): Promise<void> {
  await update(NOTES, (stored) =>
    parse(stored).filter((note) => !(isFor(sent)(note) && note.text === sent.text)),
  )
}
