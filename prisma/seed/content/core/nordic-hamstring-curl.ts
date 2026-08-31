import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'nordic-hamstring-curl',
  name: 'Nordic hamstring curl',
  movementPattern: 'KNEE_FLEXION',
  primaryMuscle: 'HAMSTRINGS',
  secondaryMuscles: ['CALVES'],
  equipment: 'BODYWEIGHT',
  fatigueCost: 2,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 5, high: 10 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Ankle anchor',
        text: 'Your heels need something that will not lift: a loaded barbell, a strap round a rack upright, a training partner pinning them down. Pad under the shins as well, or the pressure there ends the set before your hamstrings do.',
      },
      {
        label: 'One straight line',
        text: 'Knees, hips and shoulders stay in a single line the whole way down. Folding at the hips lowers your chest for free and unloads the hamstrings, and it is the fault that turns this into nothing.',
      },
      {
        label: 'The descent',
        text: 'Dig your heels back into the anchor and think about dragging them toward your backside as you fall. Lower as slowly as you can hold: the part that matters is the far end of the range, where the hamstring is long and still fighting.',
      },
      {
        label: 'Catch and reset',
        text: 'Hands out, catch the floor the instant you stop controlling the fall, then push off to get back to the top — the lowering is the work, the way up is transport. If you lose control in the first third of the range, stack something under your chest to catch on and lower that stack as you get stronger.',
      },
    ],
  },
}

export default exercise
