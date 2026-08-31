import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'reverse-pec-deck',
  name: 'Reverse pec deck',
  movementPattern: 'REAR_DELT',
  primaryMuscle: 'REAR_DELT',
  secondaryMuscles: ['TRAPS'],
  equipment: 'MACHINE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 12, high: 20 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Seat height',
        text: 'Chest on the pad, seat set so the handles sit level with your shoulders. Handles above that line and you row with the traps; below it and the lats start taking the pull.',
      },
      {
        label: 'Grip choice',
        text: 'Take the neutral, thumbs-up handles if the machine offers both. Palms-down feels stronger but measures lower for rear delt and infraspinatus in EMG work on this exact movement.',
      },
      {
        label: 'Fixed elbow',
        text: 'Set a small bend in the elbow and hold that exact angle end to end. If the arm straightens and bends as you go, the triceps are pushing the handles apart for you.',
      },
      {
        label: 'Where to stop',
        text: 'Finish when the elbows reach the line of your torso or just behind it. Pulling further is shoulder blades squeezing together, which is trap and rhomboid work with the rear delt already done.',
      },
    ],
  },
}

export default exercise
