import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'conventional-deadlift',
  name: 'Conventional deadlift',
  movementPattern: 'HINGE',
  primaryMuscle: 'BACK',
  secondaryMuscles: ['HAMSTRINGS', 'GLUTES', 'TRAPS', 'LOWER_BACK'],
  equipment: 'BARBELL',
  fatigueCost: 3,
  isUnilateral: false,
  defaultRepRange: { low: 4, high: 8 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the bar over your midfoot, feet about hip width apart.',
      'Hinge down and take a grip just outside your legs.',
      'Bring your shins forward to the bar. Chest up, spine neutral.',
      'Squeeze the lats and pull the slack out of the bar — you should hear it click.',
      'Brace all the way around your midsection, then drive the floor away, keeping the bar against your legs.',
      'Lock out hips and shoulders together. Stand tall, no leaning back at the top.',
    ],
    cues: [
      {
        label: 'Bar position',
        text: 'Over the midfoot. Looking down, the bar should hide your shoelaces. Further forward and every rep starts with a swing.',
      },
      {
        label: 'Stance',
        text: 'Hip width, roughly six to eight inches between the heels. Shins about an inch off the bar before you reach down.',
      },
      {
        label: 'Grip',
        text: 'Just outside your legs. A wide grip drops your shoulders and lengthens the pull for no benefit.',
      },
      {
        label: 'Lats',
        text: 'Squeeze your armpits shut and think about bending the bar toward you. That is what keeps it travelling up your legs instead of drifting away.',
      },
      {
        label: 'Brace',
        text: 'Big breath into the belly, brace 360° like you are about to be punched, then take the slack out. Brace first, pull second.',
      },
      {
        label: 'Lockout',
        text: 'Hips and shoulders arrive at the same time. Squeeze the glutes and stop — hyperextending adds nothing to the lift and puts the finish on your lumbar spine instead of your hips.',
      },
    ],
    commonMistakes: [
      {
        label: 'Hips shoot up before the bar moves',
        why: 'The bar drifts forward and the lower back ends up doing the work the legs were supposed to do.',
        fix: 'Brace and take the slack out before you pull. Then push the floor away with your legs rather than lifting your chest.',
      },
      {
        label: 'Setting up with the bar too far from the shins',
        why: 'The bar swings back into your legs off the floor, so the first inch of every rep is wasted correcting it.',
        fix: 'Reset with the bar over the midfoot and bring your shins to the bar, not the bar to your shins.',
      },
      {
        label: 'Squatting the weight up',
        why: 'Hips too low pushes the bar forward and turns a hinge into a squat you have no leverage for.',
        fix: 'Raise the hips until your shoulders sit just in front of the bar. Shins near vertical, not driving forward.',
      },
      {
        label: 'Yanking with bent elbows',
        why: 'Your arms are cables, not engines. Distal biceps tears in the deadlift happen to the supinated arm of a mixed grip, and a flexed elbow is what loads that tendon.',
        fix: 'Straight arms throughout. Pull the slack out of the bar first, then drive.',
      },
    ],
  },
}

export default exercise
