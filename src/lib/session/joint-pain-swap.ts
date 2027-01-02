import 'server-only'
import {
  getActiveProgram,
  getPreviousBlock,
  getSwapCandidates,
  type StoredProgram,
} from '@/lib/db/programs'
import { saveChangedLifts } from '@/lib/db/changed-lifts'
import { planJointPainSwaps, swapsFor, type JointPainPlan } from '@/lib/program/adjust'
import { jointName } from '@/lib/program/autoregulation'
import type { SwapCandidate } from '@/lib/program/catalogue'
import { repsAfterSwap } from '@/lib/program/rep-range'
import { pairSupersets } from '@/lib/program/supersets'
import { jointSchema, type Joint, type JointAnswer } from '@/lib/validation/domain'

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
  const unwanted = new Set([...painfulIds, ...program.constraints.excludedExerciseIds])
  const candidates = catalogue.filter(({ id }) => !unwanted.has(id) || exerciseIds.includes(id))
  const equipment = new Set(program.constraints.availableEquipment)
  const trained = day.slots.filter((slot) => exerciseIds.includes(slot.exercise.id))
  const { experience } = program.constraints
  const planFor = (joint: Joint | null) =>
    planJointPainSwaps(trained, candidates, equipment, joint, experience)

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
        const gentler = swaps.find(({ from }) => from.id === slot.exercise.id)?.to
        if (!gentler) continue
        Object.assign(slot, repsAfterSwap(slot, gentler))
        slot.exercise = gentler
        slot.hasDropSet = false
      }
      pairSupersets(slots, program.constraints)
    }
    return { key: day.name, name: day.name, dayIndex: day.dayIndex, slots }
  })

  const changes = swaps.map(({ from, to }) => `${from.name} was swapped for ${to.name}`).join(', ')
  await saveChangedLifts(userId, program, {
    days,
    catalogue,
    note: `You reported ${painfulJoint ? jointName(painfulJoint) : 'joint'} pain, so ${changes}. The number of sets is unchanged.`,
  })
  return true
}
