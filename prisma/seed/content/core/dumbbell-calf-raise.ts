import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'dumbbell-calf-raise',
  name: 'Standing dumbbell calf raise',
  movementPattern: 'CALF',
  primaryMuscle: 'CALVES',
  secondaryMuscles: [],
  equipment: 'DUMBBELL',
  fatigueCost: 1,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 10, high: 20 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Foot placement',
        text: 'Balls of the feet on a step or a stacked plate, heels hanging clear of the edge, one dumbbell in each hand at your sides. Standing on flat ground removes the bottom half of the range, and that is the half the calves grow from.',
      },
      {
        label: 'Knees straight',
        text: 'Keep the knees locked out for every rep. A bent knee slackens the gastrocnemius where it crosses the joint, and the straight-leg position is the entire reason to do this standing.',
      },
      {
        label: 'Bottom position',
        text: 'Sink the heels as far below the step as your ankles allow, then hold there a beat before you press up. The pause drains the stored energy out of the Achilles, so the muscle lifts you rather than the tendon bouncing you.',
      },
      {
        label: 'Load ceiling',
        text: 'Your calves carry your bodyweight all day, so two hand-held dumbbells rarely trouble them and your grip quits first. When that happens, slow the lowering and sit longer in the bottom stretch instead of hunting for heavier dumbbells.',
      },
    ],
  },
}

export default exercise
