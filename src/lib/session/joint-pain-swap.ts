import 'server-only'
import {
  getActiveProgram,
  getMuscleBudgets,
  getPreviousBlock,
  getSwapCandidates,
  type StoredProgram,
} from '@/lib/db/programs'
import { daysToPayload, saveProgram } from '@/lib/db/programs-write'
import { planJointPainSwaps, swapsFor, type JointPainPlan } from '@/lib/program/adjust'
import { jointName } from '@/lib/program/autoregulation'
import { weeklyTargets } from '@/lib/program/budget'
import { targetsAfterCuts } from '@/lib/program/carry'
import type { SwapCandidate } from '@/lib/program/catalogue'
import { shortfallNotes } from '@/lib/program/generate'
import { buildVolumeLedger } from '@/lib/program/ledger'
import { pairSupersets } from '@/lib/program/supersets'
import { estimateSessionMinutes } from '@/lib/program/time'
import { jointSchema, type Joint, type JointAnswer, type Split } from '@/lib/validation/domain'

/** The session's place in its block. Position, not day id: a mid-block swap changes the ids. */
export interface SessionPosition {
  rootProgramId: string
  dayIndex: number
  weekIndex: number
  /** What the session trained, so a lift replaced since is not blamed for its pain. */
  exerciseIds: readonly string[]
}

export interface JointPainSwap {
  program: StoredProgram
  catalogue: SwapCandidate[]
  dayIndex: number
  /** For every answer to "Where?", so the sheet can show any of them without asking again. */
  plans: Record<JointAnswer, JointPainPlan>
}

/**
 * What reporting joint pain in this session would do to the day's lifts.
 *
 * Read by the session page to say what will happen and by the finish action to do it. Null
 * when there is no later session to change: the block is on its last week, or the session was
 * left over from an earlier block and says nothing about the same position in this one.
 *
 * A lift the session did not train is left out. Finishing can be retried after the swap has
 * landed, and without this each retry would step the replacement down again.
 */
export async function findJointPainSwap(
  userId: string,
  { rootProgramId, dayIndex, weekIndex, exerciseIds }: SessionPosition,
): Promise<JointPainSwap | null> {
  const [program, catalogue] = await Promise.all([getActiveProgram(userId), getSwapCandidates()])
  if (!program || program.rootProgramId !== rootProgramId || weekIndex >= program.weeks) return null

  const day = program.days.find((entry) => entry.dayIndex === dayIndex)
  if (!day) return null

  // Swapping one lift that hurt for another is no help. The session's own lifts stay in, because
  // they are what is being compared against.
  const { painfulIds } = await getPreviousBlock(userId, program)
  const candidates = catalogue.filter(
    ({ id }) => !painfulIds.includes(id) || exerciseIds.includes(id),
  )
  const equipment = new Set(program.constraints.availableEquipment)
  const trained = day.slots.filter((slot) => exerciseIds.includes(slot.exercise.id))
  const planFor = (joint: Joint | null) => planJointPainSwaps(trained, candidates, equipment, joint)

  return {
    program,
    catalogue,
    dayIndex,
    plans: {
      ...(Object.fromEntries(jointSchema.options.map((joint) => [joint, planFor(joint)])) as Record<
        Joint,
        JointPainPlan
      >),
      UNSURE: planFor(null),
    },
  }
}

/**
 * Replaces the lifts that hurt with gentler ones, on the day they hurt.
 *
 * A new frozen program is written rather than the current one edited, for the same reason
 * every other change to a block writes one: sessions already logged must keep pointing at
 * the plan they were performed under. The week count carries over, so this is a change of
 * exercise and not a restart.
 *
 * If nothing gentler exists for a slot, that slot keeps its lift. Swapping for the sake of
 * swapping would be worse than leaving it, and the user still has the manual route.
 *
 * A one-armed replacement takes longer, so the minutes are worked out again, but nothing is cut
 * to fit them: losing a second lift is no answer to one that hurt.
 */
export async function swapPainfulLifts(
  userId: string,
  { program, catalogue, dayIndex, plans }: JointPainSwap,
  painfulJoint: Joint | null,
  painfulIds: readonly string[],
  replacedIds: readonly string[],
): Promise<boolean> {
  const swaps = swapsFor(
    plans[painfulJoint ?? 'UNSURE'],
    painfulIds,
    replacedIds,
    ({ from }) => from.id,
  ).flatMap(({ from, to }) => (to ? [{ from, to }] : []))
  if (swaps.length === 0) return false

  const days = program.days.map((day) => {
    const slots = day.slots.map((slot) => ({ ...slot }))
    if (day.dayIndex === dayIndex) {
      for (const slot of slots) {
        slot.exercise = swaps.find(({ from }) => from.id === slot.exercise.id)?.to ?? slot.exercise
      }
      pairSupersets(slots)
    }
    return { key: day.name, name: day.name, dayIndex: day.dayIndex, slots }
  })

  const { constraints, report } = program
  const uncovered = report?.uncovered ?? []
  const trimmed = report?.trimmed ?? []
  const carried = report?.carried ?? {}
  // The target muscles are the same, but what the new lifts train on the side may not be.
  const ledger = buildVolumeLedger({
    days,
    targets: targetsAfterCuts(
      weeklyTargets(await getMuscleBudgets(), constraints.priorityMuscles, constraints.experience),
      carried,
    ),
    uncovered,
    trimmed,
    catalogue,
    availableEquipment: new Set(constraints.availableEquipment),
    daysPerWeek: constraints.daysPerWeek,
    sessionMinutes: constraints.sessionMinutes,
  })
  const shortfalls = shortfallNotes(ledger)
  const earlierNotes = (report?.notes ?? []).filter(
    ({ kind }) => kind !== 'SHORTFALL' && (kind !== 'ALL_CLEAR' || shortfalls.length === 0),
  )
  const changes = swaps.map(({ from, to }) => `${from.name} was swapped for ${to.name}`).join(', ')

  await saveProgram(userId, {
    split: program.split as Split,
    splitName: report?.splitName ?? program.name,
    weeks: program.weeks,
    // The block continues where it was. This is a change of exercise, not a restart, so the
    // week carries over and the lineage carries with it — otherwise the new day ids would
    // orphan every session already logged this week and the app would offer them again.
    startAtWeek: program.currentWeek,
    rootProgramId: program.rootProgramId,
    constraints,
    report: {
      splitName: report?.splitName ?? program.name,
      splitRationale: report?.splitRationale ?? '',
      estimatedMinutesPerDay: days.map((day) => estimateSessionMinutes(day.slots)),
      ledger,
      notes: [
        {
          kind: 'REDISTRIBUTED',
          text: `You reported ${painfulJoint ? jointName(painfulJoint) : 'joint'} pain, so ${changes}. The number of sets is unchanged.`,
        },
        ...earlierNotes,
        ...shortfalls,
      ],
      uncovered,
      trimmed,
      carried,
    },
    days: daysToPayload(days),
  })

  return true
}
