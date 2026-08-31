import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'back-extension',
  name: '45-degree back extension',
  movementPattern: 'HINGE',
  primaryMuscle: 'GLUTES',
  secondaryMuscles: ['HAMSTRINGS', 'LOWER_BACK'],
  equipment: 'BODYWEIGHT',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 10, high: 15 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Pad height',
        text: 'Set the top of the pad an inch or two below your hip crease so your pelvis can fold over the edge. Set it up on your stomach and your hips cannot move, so your lower back is forced to do the whole rep.',
      },
      {
        label: 'Pelvis and spine',
        text: 'Tuck your pelvis under, round your upper back slightly and drop your chin toward your chest, then hold that shape for the whole set. Glutes and hamstrings both work hard here whatever you do, but the tuck slackens the hamstrings and stops the spine extending, which shifts the balance toward the glutes.',
      },
      {
        label: 'Foot position',
        text: 'Turn your toes out around thirty degrees and leave a soft bend in the knees. Toes straight ahead with locked knees drags the work back toward the hamstrings.',
      },
      {
        label: 'Top position',
        text: 'Stop the moment your torso is in line with your legs and squeeze. Go further and the pelvic tuck you set up with unwinds, which hands the last few degrees straight back to the erectors this whole setup was arranged to keep out of the rep.',
      },
    ],
  },
}

export default exercise
