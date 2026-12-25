import 'server-only'
import { getActiveProgram, getSwapCandidates, type StoredProgram } from '@/lib/db/programs'
import { saveProgram } from '@/lib/db/programs-write'
import { planAnchorSwaps, type AnchorSwap } from '@/lib/program/adjust'
import { jointName } from '@/lib/program/autoregulation'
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
  dayIndex: number
  /** For every answer to "Where?", so the sheet can show any of them without asking again. */
  anchors: Record<JointAnswer, AnchorSwap[]>
}

/**
 * What reporting joint pain in this session would do to the day's anchors.
 *
 * Read by the session page to say what will happen and by the finish action to do it. Null
 * when there is no later session to change: the block is on its last week, or the session was
 * left over from an earlier block and says nothing about the same position in this one.
 *
 * An anchor the session did not train is left out. Finishing can be retried after the swap has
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

  const equipment = new Set(program.constraints.availableEquipment)
  const trained = day.slots.filter((slot) => exerciseIds.includes(slot.exercise.id))
  const planFor = (joint: Joint | null) => planAnchorSwaps(trained, catalogue, equipment, joint)

  return {
    program,
    dayIndex,
    anchors: {
      ...(Object.fromEntries(jointSchema.options.map((joint) => [joint, planFor(joint)])) as Record<
        Joint,
        AnchorSwap[]
      >),
      UNSURE: planFor(null),
    },
  }
}

/**
 * Replaces one day's anchors with gentler variants, because a joint hurts.
 *
 * A new frozen program is written rather than the current one edited, for the same reason
 * every other change to a block writes one: sessions already logged must keep pointing at
 * the plan they were performed under. The week count carries over, so this is a change of
 * exercise and not a restart.
 *
 * If nothing gentler exists for a slot, that slot keeps its lift. Swapping for the sake of
 * swapping would be worse than leaving it, and the user still has the manual route.
 */
export async function swapDayAnchors(
  userId: string,
  { program, dayIndex, anchors }: JointPainSwap,
  painfulJoint: Joint | null,
): Promise<boolean> {
  const replacements = new Map(
    anchors[painfulJoint ?? 'UNSURE'].flatMap(({ order, to }) =>
      to ? [[order, to.id] as const] : [],
    ),
  )
  const swapped = replacements.size
  if (swapped === 0) return false

  const days = program.days.map((day) => ({
    dayIndex: day.dayIndex,
    name: day.name,
    slots: day.slots.map((slot) => {
      const replacementId = day.dayIndex === dayIndex ? replacements.get(slot.order) : undefined

      return {
        exerciseId: replacementId ?? slot.exercise.id,
        order: slot.order,
        role: slot.role,
        targetSets: slot.targetSets,
        repRangeLow: slot.repRangeLow,
        repRangeHigh: slot.repRangeHigh,
        restSeconds: slot.restSeconds,
        supersetGroup: slot.supersetGroup,
      }
    }),
  }))

  const report = program.report
  await saveProgram(userId, {
    split: program.split as Split,
    splitName: report?.splitName ?? program.name,
    weeks: program.weeks,
    // The block continues where it was. This is a change of exercise, not a restart, so the
    // week carries over and the lineage carries with it — otherwise the new day ids would
    // orphan every session already logged this week and the app would offer them again.
    startAtWeek: program.currentWeek,
    rootProgramId: program.rootProgramId,
    constraints: program.constraints,
    report: {
      splitName: report?.splitName ?? program.name,
      splitRationale: report?.splitRationale ?? '',
      estimatedMinutesPerDay: report?.estimatedMinutesPerDay ?? [],
      // Volume is deliberately unchanged, so the ledger carries over untouched.
      ledger: report?.ledger ?? { rows: [], shortfalls: [] },
      notes: [
        {
          kind: 'REDISTRIBUTED',
          text: `You reported ${painfulJoint ? jointName(painfulJoint) : 'joint'} pain, so ${swapped === 1 ? 'one anchor lift on that day was' : `${swapped} anchor lifts on that day were`} swapped for a gentler one. Volume is unchanged.`,
        },
        ...(report?.notes ?? []),
      ],
      uncovered: report?.uncovered ?? [],
      trimmed: report?.trimmed ?? [],
    },
    days,
  })

  return true
}
