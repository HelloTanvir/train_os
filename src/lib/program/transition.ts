export type BlockTransitionKind =
  'FINISH_BLOCK' | 'SWAP_ACCESSORIES' | 'DELOAD_THEN_REBUILD' | 'EMERGENCY_REBUILD'

export interface BlockTransitionOption {
  kind: BlockTransitionKind
  title: string
  /** The honest consequence, not the sales pitch. */
  consequence: string
  isRecommended: boolean
}

/**
 * Four ways out of a block mid-way, each with what it actually costs.
 *
 * The recommendation moves with how far through the block the user is. Two weeks from the
 * deload, finishing is nearly free; in week one it is two months of waiting, and telling
 * someone to wait that long is how they stop using the app instead.
 *
 * The warning below every option is the one thing the evidence is unambiguous about:
 * rotating exercises every session is the pattern that clearly backfires. Anchors are fixed
 * within a block and accessories rotate at block boundaries, and that is why.
 */
export const EXERCISE_ROTATION_WARNING =
  'Changing exercises every session is the one pattern that clearly backfires: less practice per lift, lower loads, unreadable progression.'

export function blockTransitionOptions(input: {
  currentWeek: number
  totalWeeks: number
  /** Set when the reason is an injury or a gym that no longer has the equipment. */
  isEmergency?: boolean
}): BlockTransitionOption[] {
  const weeksLeft = Math.max(0, input.totalWeeks - input.currentWeek)
  const nearlyDone = weeksLeft <= 3

  const recommended: BlockTransitionKind = input.isEmergency
    ? 'EMERGENCY_REBUILD'
    : nearlyDone
      ? 'FINISH_BLOCK'
      : 'SWAP_ACCESSORIES'

  const options: BlockTransitionOption[] = [
    {
      kind: 'FINISH_BLOCK',
      title: 'Keep going',
      consequence: nearlyDone
        ? `${weeksLeft} week${weeksLeft === 1 ? '' : 's'} left. The next block brings in new smaller lifts on its own.`
        : `${weeksLeft} weeks left, which is a long time to wait if the plan is not working for you.`,
      isRecommended: recommended === 'FINISH_BLOCK',
    },
    {
      kind: 'SWAP_ACCESSORIES',
      title: 'Change the smaller lifts',
      consequence:
        'The main lifts stay, so your progress on them carries on. For when you are bored of the rest.',
      isRecommended: recommended === 'SWAP_ACCESSORIES',
    },
    {
      kind: 'DELOAD_THEN_REBUILD',
      title: 'Take the easy week now',
      consequence: `Costs you ${input.currentWeek} week${input.currentWeek === 1 ? '' : 's'} of build-up on the current lifts, and the block ends after it.`,
      // Never the recommendation. It throws away progression to buy a fresh start the
      // block's own deload was going to provide anyway; it is here because someone who
      // genuinely wants it should be able to choose it knowingly.
      isRecommended: false,
    },
    {
      kind: 'EMERGENCY_REBUILD',
      title: 'Build a new plan',
      consequence:
        'For another plan, an injury, different equipment or different days. Main lifts you can still do stay.',
      isRecommended: recommended === 'EMERGENCY_REBUILD',
    },
  ]

  return options
}
