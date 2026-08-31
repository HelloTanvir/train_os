import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'reverse-nordic-curl',
  name: 'Reverse Nordic curl',
  movementPattern: 'KNEE_EXTENSION',
  primaryMuscle: 'QUADS',
  secondaryMuscles: ['ABS'],
  equipment: 'BODYWEIGHT',
  fatigueCost: 2,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 6, high: 12 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Start position',
        text: 'Kneel with a pad under the knees, feet flat or toes tucked, and stand tall from knees to head. Sitting back onto your heels first takes the tension off before you have loaded anything.',
      },
      {
        label: 'Hips stay open',
        text: 'The hips do not fold. Squeeze the glutes and keep a straight line from knee to shoulder the whole way down — the moment you hinge, the quads stop lengthening and this becomes a lean.',
      },
      {
        label: 'The lowering',
        text: 'Lean back only as far as you can still control, and go slowly. The rectus femoris is longest near the bottom and that is where this exercise earns its place, so the last few degrees matter more than the first.',
      },
      {
        label: 'Regressing it',
        text: 'Most people cannot control the full range at first. Hold a band anchored in front of you or set a bench behind to catch on, and shorten the range until you can lower without falling. Reaching the floor is not the goal.',
      },
    ],
  },
}

export default exercise
