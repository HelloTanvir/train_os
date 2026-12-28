import { get, update } from 'idb-keyval'
import { z } from 'zod'
import { sessionFeedbackSchema } from '@/lib/validation/session'

/**
 * Finished workouts the server has not heard about yet.
 *
 * Kept beside the set queue rather than in it: sets are sent from the open session, but a finished
 * one has been left behind, so any screen has to be able to send it.
 */
const KEY = 'ledger:waiting'

const waitingWorkoutSchema = z.object({
  sessionId: z.string().min(1),
  /** Whose it is. Someone else may sign in on this phone before it is sent. */
  userId: z.string().min(1),
  feedback: sessionFeedbackSchema,
  endedAt: z.date(),
})

export type WaitingWorkout = z.infer<typeof waitingWorkoutSchema>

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

export async function readWaiting(userId: string): Promise<WaitingWorkout[]> {
  const stored = await get(KEY).catch(() => undefined)
  return parse(stored).filter((workout) => workout.userId === userId)
}

/** Resolves false when storage refuses, which means closing the page would lose the workout. */
export async function keepWaiting(workout: WaitingWorkout): Promise<boolean> {
  return change((others) => [...others, workout], workout.sessionId)
}

export async function forgetWaiting(sessionId: string): Promise<void> {
  await change((others) => others, sessionId)
}

async function change(
  next: (others: WaitingWorkout[]) => WaitingWorkout[],
  sessionId: string,
): Promise<boolean> {
  try {
    await update(KEY, (stored) =>
      next(parse(stored).filter((workout) => workout.sessionId !== sessionId)),
    )
  } catch {
    return false
  }
  for (const listener of listeners) listener()
  return true
}
