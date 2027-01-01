import 'server-only'
import { db } from '@/lib/db/client'
import { MEDIA_SELECT, mediaView, type ExerciseMediaView } from '@/lib/db/exercises'
import { getImportedPerformance, getLiftSessions, type LiftSession } from '@/lib/db/history'
import {
  CATALOGUE_SELECT,
  getNamedPainfulLifts,
  getProgrammableCatalogue,
  JOINT_LOAD_SELECT,
} from '@/lib/db/programs'
import { getGymWeights } from '@/lib/db/gym'
import { getLiftNotes } from '@/lib/db/lift-preferences'
import { getPersonalBests, getPreviousPerformance } from '@/lib/db/sessions'
import { humanise } from '@/lib/format'
import { alternativesFor } from '@/lib/program/adjust'
import type { CatalogueExercise } from '@/lib/program/catalogue'
import type { Constraints } from '@/lib/program/constraints'
import { hasDropSetsIn, isDroppable } from '@/lib/program/drop-sets'
import type { EffectiveSlot } from '@/lib/program/effective'
import {
  progressExercise,
  weekPrescription,
  type ProgressionAction,
} from '@/lib/program/progression'
import { startingLoadFromHistory } from '@/lib/program/starting-load'
import { warmupRamps, type WarmupRamp } from '@/lib/program/warmup'
import type { JointLoads, MovementPattern, Muscle, SlotRole, Unit } from '@/lib/validation/domain'
import { exerciseGuideContentSchema, type ExerciseGuideContent } from '@/lib/validation/guide'
import {
  EXTRA_LIFT_REST_SECONDS,
  EXTRA_LIFT_SETS,
  extraSlotId,
  type LiftOption,
} from './extra-lifts'
import type { LiftInput, SlotInput } from './use-session-log'

/** Everything the session screen shows about one lift, whether it is planned or stands in. */
export interface LiftView extends LiftInput {
  name: string
  joints: JointLoads
  /** The user's own words about it. */
  note: string | null
  /** Its last workouts, newest first. Null until the server has been asked, which needs signal. */
  history: LiftSession[] | null
  warmup: WarmupRamp
  /** Whether it can end with a drop set today: not after it hurt, and only where that is quick. */
  canDrop: boolean
  guide: {
    name: string
    summary: string
    demonstration: ExerciseMediaView | null
    content: ExerciseGuideContent
  }
  /** The progression verdict on last session, and what it means for today's numbers. */
  progression: {
    action: ProgressionAction
    nextWeight: number | null
    nextRepTarget: number
    reason: string
  } | null
}

export interface SessionSlotView extends SlotInput, LiftView {
  role: SlotRole
  /** What the planned lift trains. A lift standing in for it trains the same. */
  muscle: Muscle
  isUnilateral: boolean
  restSeconds: number
  supersetGroup: string | null
  /** Whether the plan ends it with a drop set this week. */
  hasDropSet: boolean
  /** Drops already on the server. `logged` has only the sets before them. */
  loggedDrops: SlotInput['logged']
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
  hasDropSet: boolean
  exercise: Omit<CatalogueExercise, 'movementPattern'> & { movementPattern: MovementPattern | null }
}>

type LoggedRow = SlotInput['logged'][number] & { programSlotId: string | null; isDropSet: boolean }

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

/** Lifts added to a workout by hand, as slots after the planned ones. */
async function getExtraSlots(exerciseIds: readonly string[]): Promise<PlannedSlot[]> {
  if (exerciseIds.length === 0) return []
  const exercises = await db().exercise.findMany({
    where: { id: { in: [...exerciseIds] } },
    orderBy: { name: 'asc' },
    select: CATALOGUE_SELECT,
  })
  return exercises.map((exercise, index) => ({
    id: extraSlotId(exercise.id),
    order: 100 + index,
    role: 'ISOLATION',
    targetSets: EXTRA_LIFT_SETS,
    plannedSets: EXTRA_LIFT_SETS,
    effectiveSets: EXTRA_LIFT_SETS,
    repRangeLow: exercise.defaultRepLow,
    repRangeHigh: exercise.defaultRepHigh,
    restSeconds: EXTRA_LIFT_REST_SECONDS,
    supersetGroup: null,
    hasDropSet: false,
    exercise,
  }))
}

/** One lift the user is adding to a workout, with its history. Null when there is no such lift. */
export async function getExtraSlot(
  user: { id: string; unitPreference: Unit },
  exerciseId: string,
  weekIndex: number,
  constraints: Constraints,
): Promise<SessionSlotView | null> {
  const slots = await getExtraSlots([exerciseId])
  const [slot] = await getSessionSlots(user, { slots, weekIndex, constraints, logged: [] })
  return slot ? { ...slot, alternatives: [] } : null
}

/** Every lift that can be added: the ones a plan can use, without ones that hurt or are unwanted. */
export async function getLiftOptions(
  userId: string,
  { excludedExerciseIds }: Constraints,
): Promise<LiftOption[]> {
  const painfulIds = await getNamedPainfulLifts(userId)
  const rows = await db().exercise.findMany({
    where: {
      status: 'PUBLISHED',
      isProgrammable: true,
      id: { notIn: [...painfulIds, ...excludedExerciseIds] },
    },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      primaryMuscle: true,
      equipment: true,
      defaultRepLow: true,
      defaultRepHigh: true,
    },
  })
  return rows.map(({ id, name, equipment, ...row }) => ({
    id,
    name,
    equipment,
    muscle: row.primaryMuscle,
    repRangeLow: row.defaultRepLow,
    repRangeHigh: row.defaultRepHigh,
  }))
}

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
    slots: planned,
    weekIndex,
    constraints,
    logged: rows,
  }: {
    slots: readonly PlannedSlot[]
    weekIndex: number
    constraints: Constraints
    /** Sets already on the server, so a session picked up on a second device is not blank. */
    logged: readonly LoggedRow[]
  },
): Promise<SessionSlotView[]> {
  const logged = rows.map((set) => ({
    ...set,
    programSlotId: set.programSlotId ?? extraSlotId(set.exerciseId),
  }))
  const slots = [
    ...planned,
    ...(await getExtraSlots(
      rows.filter((set) => set.programSlotId === null).map((set) => set.exerciseId),
    )),
  ]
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
    // An added lift was picked freely, so there is nothing to stand in for.
    const offered =
      movementPattern && planned.includes(slot)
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
  const [lifts, previous, imported, bests, notes, history, gym] = await Promise.all([
    db().exercise.findMany({ where: { id: { in: liftIds } }, select: LIFT_SELECT }),
    getPreviousPerformance(user.id, liftIds),
    getImportedPerformance(user.id, liftIds),
    getPersonalBests(user.id, liftIds),
    getLiftNotes(user.id, liftIds),
    getLiftSessions(user.id, liftIds),
    getGymWeights(user.id, user.unitPreference),
  ])
  const byId = new Map(lifts.map((lift) => [lift.id, lift]))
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
          daysAway: last.daysAway,
          painLastTime: last.pain,
          repRangeLow: slot.repRangeLow,
          repRangeHigh: slot.repRangeHigh,
          week,
          equipment: lift.equipment,
          unit: user.unitPreference,
          gym,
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
          gym,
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
        canDrop: isDroppable(lift.equipment) && !last?.pain,
        note: notes.get(exerciseId) ?? null,
        history: history.get(exerciseId) ?? [],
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

  const loggedIn = (slotId: string, isDropSet: boolean) =>
    logged
      .filter((set) => set.programSlotId === slotId && set.isDropSet === isDropSet)
      .map(({ programSlotId: _slot, isDropSet: _drop, ...set }) => set)

  return slots.flatMap((slot, index) =>
    liftView(index, slot.exercise.id).map((planned) => ({
      ...planned,
      slotId: slot.id,
      role: slot.role,
      muscle: slot.exercise.primaryMuscle,
      isUnilateral: slot.exercise.isUnilateral,
      targetSets: slot.effectiveSets,
      repRangeLow: slot.repRangeLow,
      repRangeHigh: slot.repRangeHigh,
      targetRir: week.rirHigh,
      unit: user.unitPreference,
      gym,
      restSeconds: slot.restSeconds,
      supersetGroup: slot.supersetGroup,
      hasDropSet: slot.hasDropSet && hasDropSetsIn(weekIndex),
      logged: loggedIn(slot.id, false),
      loggedDrops: loggedIn(slot.id, true),
      alternatives: (alternativeIds[index] ?? []).flatMap((id) => liftView(index, id)),
    })),
  )
}
