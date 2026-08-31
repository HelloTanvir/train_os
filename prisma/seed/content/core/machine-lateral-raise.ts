import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'machine-lateral-raise',
  name: 'Machine lateral raise',
  movementPattern: 'LATERAL_RAISE',
  primaryMuscle: 'SIDE_DELT',
  secondaryMuscles: [],
  equipment: 'MACHINE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 10, high: 15 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Pivot alignment',
        text: 'Set the seat so the machine pivot sits level with the bony point of your shoulder. Below it and the pads drag your arms forward across your body instead of straight out to the side.',
      },
      {
        label: 'Push with the arm',
        text: 'Drive the pads with the outside of the upper arm, just above the elbow. If you grip the handles hard you start pulling with the forearm and the lift stops being a raise.',
      },
      {
        label: 'Bottom of the range',
        text: 'Stop just short of the stack resting between reps. Loaded at the bottom, where a dumbbell gives the side delt nothing, is the whole reason this machine is worth using.',
      },
      {
        label: 'Top of the range',
        text: 'Take the upper arm to about shoulder height. Some coaches push past horizontal for the extra range and accept that the scapula rotates up and the trap takes a share; either is defensible, but pick one and hit the same height every rep so the machine gives you a number you can trust.',
      },
    ],
  },
}

export default exercise
