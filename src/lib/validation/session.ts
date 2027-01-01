import { z } from 'zod'
import { jointSchema } from './domain'

/**
 * One logged set, as it arrives from the device.
 *
 * `clientId` is generated on the device before the write is attempted, which is what makes
 * replaying an offline queue idempotent: the unique constraint on (sessionId, clientId)
 * refuses the duplicate, so the client does not have to remember what it already sent.
 */
export const setLogInputSchema = z.object({
  clientId: z.uuid(),
  exerciseId: z.string().min(1),
  programSlotId: z.string().min(1).nullable(),
  setNumber: z.int().min(1).max(50),
  weight: z.number().min(0).max(2000),
  reps: z.int().min(1).max(200),
  rir: z.int().min(0).max(10),
  isWarmup: z.boolean(),
  /** Missing on a set queued before there were drop sets. */
  isDropSet: z.boolean().optional(),
  /** When the set was actually finished, which may be well before it reaches the server. */
  completedAt: z.coerce.date(),
})

export type SetLogInput = z.infer<typeof setLogInputSchema>

/** What can be corrected about a set once its workout is finished. */
export const setCorrectionSchema = setLogInputSchema.pick({ weight: true, reps: true, rir: true })

export type SetCorrection = z.infer<typeof setCorrectionSchema>

export const setLogBatchSchema = z.object({
  sessionId: z.string().min(1),
  sets: z.array(setLogInputSchema).min(1).max(200),
})

/**
 * A workout started on the phone, which names the session so that it can start with no signal.
 * `endedAt` is there when it was finished before the server heard of it.
 */
export const sessionStartSchema = z.object({
  sessionId: z.uuid(),
  programDayId: z.string().min(1),
  weekIndex: z.int().min(1),
  startedAt: z.date(),
  endedAt: z.date().optional(),
})

export type SessionStartInput = z.infer<typeof sessionStartSchema>

/** Seat height, grip: what to see beside a lift. Empty takes the note away. */
export const liftNoteSchema = z.string().trim().max(300)

/** The four taps after a session. Each is 0, 1 or 2 and the database enforces it too. */
export const sessionFeedbackSchema = z
  .object({
    pump: z.int().min(0).max(2),
    soreness: z.int().min(0).max(2),
    jointPain: z.int().min(0).max(2),
    workload: z.int().min(0).max(2),
    /** Asked only after real pain. Null when the user was not sure which joint it was. */
    painfulJoint: jointSchema.nullish(),
    /** The lifts that hurt. Empty when the user was not sure which. */
    painfulExerciseIds: z.array(z.string().min(1)).max(20).optional(),
  })
  .refine((feedback) => !feedback.painfulJoint || feedback.jointPain === 2, {
    message: 'A joint only goes with real pain.',
    path: ['painfulJoint'],
  })
  .refine((feedback) => !feedback.painfulExerciseIds?.length || feedback.jointPain === 2, {
    message: 'A lift only goes with real pain.',
    path: ['painfulExerciseIds'],
  })

export type SessionFeedbackInput = z.infer<typeof sessionFeedbackSchema>
