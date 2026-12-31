import 'server-only'
import { db } from '@/lib/db/client'
import { MEDIA_SELECT, mediaView, type ExerciseMediaView } from '@/lib/db/exercises'
import { getImportedPerformance } from '@/lib/db/history'
import {
  getNamedPainfulLifts,
  getProgrammableCatalogue,
  JOINT_LOAD_SELECT,
} from '@/lib/db/programs'
import { getLiftNotes } from '@/lib/db/lift-preferences'
import { getPersonalBests, getPreviousPerformance } from '@/lib/db/sessions'
import { humanise } from '@/lib/format'
import { alternativesFor } from '@/lib/program/adjust'
import type { CatalogueExercise } from '@/lib/program/catalogue'
import type { Constraints } from '@/lib/program/constraints'
import type { EffectiveSlot } from '@/lib/program/effective'
import {
  progressExercise,
  weekPrescription,
  type ProgressionAction,
} from '@/lib/program/progression'
import { startingLoadFromHistory } from '@/lib/program/starting-load'
import { warmupRamps, type WarmupRamp } from '@/lib/program/warmup'
import type { JointLoads, MovementPattern, SlotRole, Unit } from '@/lib/validation/domain'
import { exerciseGuideContentSchema, type ExerciseGuideContent } from '@/lib/validation/guide'
import type { LiftInput, SlotInput } from './use-session-log'

/** Everything the session screen shows about one lift, whether it is planned or stands in. */
export interface LiftView extends LiftInput {
  name: string
  joints: JointLoads
  /** The user's own words about it. */
  note: string | null
  warmup: WarmupRamp
  guide: {
    name: string
    summary: string
    demonstration: ExerciseMediaView | null
    content: ExerciseGuideContent
  }
  /** §7.8's verdict on last session, and what it means for today's numbers. */
  progression: {
    action: ProgressionAction
    nextWeight: number | null
    nextRepTarget: number
    reason: string
  } | null
}

export interface SessionSlotView extends SlotInput, LiftView {
  restSeconds: number
  supersetGroup: string | null
  alternatives: LiftView[]
}

/** A planned slot, as this week asks for it. */
type PlannedSlot = EffectiveSlot<{
  id: string
  order: number
  role: SlotRole
  targetSets: number
  repRangeLow: number
  repRangeHigh: number
  restSeconds: number
  supersetGroup: string | null
  exercise: Omit<CatalogueExercise, 'movementPattern'> & { movementPattern: MovementPattern | null }
}>

type LoggedRow = SlotInput['logged'][number] & { programSlotId: string | null }

const LIFT_SELECT = {
  id: true,
  name: true,
  primaryMuscle: true,
  secondaryMuscles: true,
  movementPattern: true,
  equipment: true,
  ...JOINT_LOAD_SELECT,
  guide: { select: { steps: true, cues: true, commonMistakes: true } },
  media: { orderBy: { order: 'asc' }, take: 1, select: MEDIA_SELECT },
} as const

/**
 * A day's slots as the session screen needs them, each with the lifts that could stand in for it
 * today.
 *
 * The alternatives come with their history and guides rather than being fetched when asked for,
 * because the machine is found taken in a gym, which is where the signal is worst.
 */
export async function getSessionSlots(
  user: { id: string; unitPreference: Unit },
  {
    slots,
    weekIndex,
    constraints,
    logged,
  }: {
    slots: readonly PlannedSlot[]
    weekIndex: number
    constraints: Constraints
    /** Sets already on the server, so a session picked up on a second device is not blank. */
    logged: readonly LoggedRow[]
  },
): Promise<SessionSlotView[]> {
  const plannedIds = slots.map((slot) => slot.exercise.id)
  const [catalogue, painfulIds] = await Promise.all([
    getProgrammableCatalogue(),
    getNamedPainfulLifts(user.id),
  ])
  const unwanted = new Set([...plannedIds, ...painfulIds, ...constraints.excludedExerciseIds])
  const candidates = catalogue.filter((lift) => !unwanted.has(lift.id))
  const equipment = new Set(constraints.availableEquipment)

  const alternativeIds = slots.map((slot) => {
    const { movementPattern } = slot.exercise
    const offered = movementPattern
      ? alternativesFor(
          { ...slot, exercise: { ...slot.exercise, movementPattern } },
          candidates,
          equipment,
        ).map((lift) => lift.id)
      : []
    // A lift already logged here stays, whatever has changed since it was picked.
    const performed = logged
      .filter((set) => set.programSlotId === slot.id)
      .map((set) => set.exerciseId)
    return [...new Set([...offered, ...performed])].filter((id) => id !== slot.exercise.id)
  })

  const liftIds = [...new Set([...plannedIds, ...alternativeIds.flat()])]
  const [rows, previous, imported, bests, notes] = await Promise.all([
    db().exercise.findMany({ where: { id: { in: liftIds } }, select: LIFT_SELECT }),
    getPreviousPerformance(user.id, liftIds),
    getImportedPerformance(user.id, liftIds),
    getPersonalBests(user.id, liftIds),
    getLiftNotes(user.id, liftIds),
  ])
  const byId = new Map(rows.map((row) => [row.id, row]))
  const week = weekPrescription(weekIndex, constraints.experience)

  const liftView = (index: number, exerciseId: string): LiftView[] => {
    const slot = slots[index]
    const lift = byId.get(exerciseId)
    if (!slot || !lift) return []

    const last = previous.get(exerciseId)
    // Null on the first exposure: there is nothing to progress from, so the first set decides the
    // rest as it is logged. See nextStartingLoad.
    const verdict = last
      ? progressExercise({
          sets: last.sets,
          prescribedSets: last.prescribedSets,
          painLastTime: last.pain,
          repRangeLow: slot.repRangeLow,
          repRangeHigh: slot.repRangeHigh,
          week,
          equipment: lift.equipment,
          unit: user.unitPreference,
        })
      : null
    const startingLoad = last
      ? null
      : startingLoadFromHistory(imported.get(exerciseId) ?? [], {
          repRangeLow: slot.repRangeLow,
          repRangeHigh: slot.repRangeHigh,
          targetRir: week.rirHigh,
          equipment: lift.equipment,
          unit: user.unitPreference,
        })
    const { kneeLoad, hipLoad, lowerBackLoad, shoulderLoad, elbowLoad, wristLoad } = lift
    const content = exerciseGuideContentSchema.parse({
      steps: lift.guide?.steps ?? [],
      cues: lift.guide?.cues ?? [],
      commonMistakes: lift.guide?.commonMistakes ?? [],
    })
    const [cover] = lift.media

    return [
      {
        exerciseId,
        name: lift.name,
        note: notes.get(exerciseId) ?? null,
        equipment: lift.equipment,
        joints: { kneeLoad, hipLoad, lowerBackLoad, shoulderLoad, elbowLoad, wristLoad },
        previous: last?.sets ?? [],
        personalBest: bests.get(exerciseId) ?? null,
        suggestedWeight: verdict?.nextWeight ?? startingLoad ?? undefined,
        suggestedReps: verdict?.nextRepTarget,
        progression: verdict && {
          action: verdict.action,
          nextWeight: verdict.nextWeight ?? null,
          nextRepTarget: verdict.nextRepTarget,
          reason: verdict.reason,
        },
        warmup:
          warmupRamps(slots.with(index, { ...slot, exercise: { ...slot.exercise, ...lift } }))[
            index
          ] ?? null,
        // Loaded with the session so the guide opens over it rather than navigating away and
        // taking the rest timer with it.
        guide: {
          name: lift.name,
          summary: [lift.movementPattern, lift.primaryMuscle]
            .flatMap((label) => (label ? [humanise(label)] : []))
            .join(' · '),
          demonstration: cover ? mediaView(cover) : null,
          content,
        },
      },
    ]
  }

  return slots.flatMap((slot, index) =>
    liftView(index, slot.exercise.id).map((planned) => ({
      ...planned,
      slotId: slot.id,
      targetSets: slot.effectiveSets,
      repRangeLow: slot.repRangeLow,
      repRangeHigh: slot.repRangeHigh,
      targetRir: week.rirHigh,
      unit: user.unitPreference,
      restSeconds: slot.restSeconds,
      supersetGroup: slot.supersetGroup,
      logged: logged
        .filter((entry) => entry.programSlotId === slot.id)
        .map(({ programSlotId: _slot, ...entry }) => entry),
      alternatives: (alternativeIds[index] ?? []).flatMap((id) => liftView(index, id)),
    })),
  )
}
