import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'low-to-high-cable-fly',
  name: 'Low-to-high cable fly',
  movementPattern: 'INCLINE_PRESS',
  primaryMuscle: 'CHEST',
  secondaryMuscles: [],
  equipment: 'CABLE',
  fatigueCost: 1,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 10, high: 15 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Pulley and stance',
        text: 'Pulleys at the lowest setting, then walk forward until they sit behind your hips and split your feet front and back. Standing level with the pulleys leaves the bottom of the rep unloaded, and the bottom is where the chest is longest.',
      },
      {
        label: 'Arm path',
        text: 'Sweep up and inward, hands finishing in front of your collarbones at about chin height. Straight up in front of you is a front raise — the hands have to cross the midline as well as rise.',
      },
      {
        label: 'Elbow angle',
        text: 'Choose a soft bend at the elbow and keep it identical all the way up. Bending and straightening turns the fly into a press and hands the last third of the work to the triceps.',
      },
      {
        label: 'Finish position',
        text: 'Let one hand pass slightly over the other at the top rather than stopping when they touch. The chest keeps adducting past the midline and the cables still have tension there.',
      },
    ],
  },
}

export default exercise
