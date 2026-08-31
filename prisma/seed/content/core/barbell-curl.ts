import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'barbell-curl',
  name: 'Barbell curl',
  movementPattern: 'CURL',
  primaryMuscle: 'BICEPS',
  secondaryMuscles: ['FOREARMS'],
  equipment: 'BARBELL',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 8, high: 12 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Grip width',
        text: 'Roughly shoulder width. EMG work has not shown a consistent grip-width effect on which head of the biceps does the work, so set it where your wrists sit quietly and stop rethinking it.',
      },
      {
        label: 'Bar choice',
        text: 'A straight bar locks you into full supination, which is what the biceps does best. If that makes your wrists or inner elbows ache, an EZ bar angles the grip halfway to neutral and costs you very little.',
      },
      {
        label: 'Elbow path',
        text: 'Elbows stay beside your ribs. Driving them forward at the top brings the front delt in and parks the bar over the elbow where it stops loading anything.',
      },
      {
        label: 'No swing',
        text: 'Both hands are fixed to one bar, so when a rep gets hard the whole torso leans back to move it. Start each rep from a dead stop with the arms straight and the ribs stacked over the hips.',
      },
    ],
  },
}

export default exercise
