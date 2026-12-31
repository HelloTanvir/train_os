import { del, get, update } from 'idb-keyval'
import { z } from 'zod'
import { sessionFeedbackSchema } from '@/lib/validation/session'

/**
 * Starts and finishes the server has not heard about yet, and the id the next workout will have.
 *
 * Kept beside the set queue rather than in it: sets are sent from the open session, but a finished
 * one has been left behind, so any screen has to be able to send it.
 */
const WAITING = 'ledger:waiting'
const NEXT = 'ledger:next'

const waitingWorkoutSchema = z.object({
  sessionId: z.string().min(1),
  /** Whose it is. Someone else may sign in on this phone before it is sent. */
  userId: z.string().min(1),
  /** Gone once the server has the session. */
  start: z
    .object({ programDayId: z.string().min(1), weekIndex: z.int(), startedAt: z.date() })
    .optional(),
  /** Missing while the workout is under way. */
  finish: z.object({ feedback: sessionFeedbackSchema, endedAt: z.date() }).optional(),
})

export type WaitingWorkout = z.infer<typeof waitingWorkoutSchema>
export type WaitingStart = NonNullable<WaitingWorkout['start']>
export type WaitingFinish = NonNullable<WaitingWorkout['finish']>

/** Each entry is checked on its own, so an unusable one cannot hide the rest. */
function parse(stored: unknown): WaitingWorkout[] {
  if (!Array.isArray(stored)) return []
  return stored.flatMap((entry) => {
    const parsed = waitingWorkoutSchema.safeParse(entry)
    return parsed.success ? [parsed.data] : []
  })
}

const listeners = new Set<() => void>()

export function onWaitingChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

async function readAll(): Promise<WaitingWorkout[]> {
  return parse(await get(WAITING).catch(() => undefined))
}

export async function readWaiting(userId: string): Promise<WaitingWorkout[]> {
  return (await readAll()).filter((workout) => workout.userId === userId)
}

export async function readWaitingSession(sessionId: string): Promise<WaitingWorkout | undefined> {
  return (await readAll()).find((workout) => workout.sessionId === sessionId)
}

/**
 * Adds a start or a finish to whatever is already waiting for the session. Resolves false when
 * storage refuses, which means closing the page would lose it.
 */
export async function keepWaiting(workout: WaitingWorkout): Promise<boolean> {
  return change(workout.sessionId, (current) => ({ ...current, ...workout }))
}

/** Drops what the server now has, or has refused. */
export async function forgetWaiting(sessionId: string, part: 'start' | 'finish'): Promise<void> {
  await change(sessionId, (current) => {
    if (!current) return undefined
    const left: WaitingWorkout = { ...current, [part]: undefined }
    return left.start || left.finish ? left : undefined
  })
}

async function change(
  sessionId: string,
  next: (current: WaitingWorkout | undefined) => WaitingWorkout | undefined,
): Promise<boolean> {
  try {
    await update(WAITING, (stored) => {
      const workouts = parse(stored)
      const changed = next(workouts.find((workout) => workout.sessionId === sessionId))
      const others = workouts.filter((workout) => workout.sessionId !== sessionId)
      return changed ? [...others, changed] : others
    })
  } catch {
    return false
  }
  for (const listener of listeners) listener()
  return true
}

const nextSchema = z.object({
  sessionId: z.string(),
  userId: z.string(),
  programDayId: z.string(),
  weekIndex: z.int(),
})

/**
 * The id a planned workout will have when it is started.
 *
 * Settled before then, because its page is saved under that id while there is signal. Asking again
 * for the same day gives the same id, so a start whose reply was lost finds its own session.
 */
export async function nextSessionId(
  userId: string,
  programDayId: string,
  weekIndex: number,
): Promise<string> {
  let sessionId: string = crypto.randomUUID()
  // Nothing opens offline on a phone that will not store this, so any id will do.
  await update(NEXT, (stored) => {
    const current = nextSchema.safeParse(stored).data
    if (
      current?.userId === userId &&
      current.programDayId === programDayId &&
      current.weekIndex === weekIndex
    ) {
      sessionId = current.sessionId
    }
    return { sessionId, userId, programDayId, weekIndex }
  }).catch(() => undefined)
  return sessionId
}

/** So the next start gets a new id. The last one belongs to a workout that was cancelled. */
export async function forgetNextSession(): Promise<void> {
  await del(NEXT).catch(() => undefined)
}

/** Where a session opens. The day and week let the server show it before it has been started. */
export function sessionPath(
  sessionId: string,
  planned?: Pick<WaitingStart, 'programDayId' | 'weekIndex'>,
): string {
  const path = `/session/${sessionId}`
  if (!planned) return path
  const query = new URLSearchParams({ day: planned.programDayId, week: String(planned.weekIndex) })
  return `${path}?${query}`
}
