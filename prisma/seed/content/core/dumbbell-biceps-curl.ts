import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'dumbbell-biceps-curl',
  name: 'Dumbbell curl',
  movementPattern: 'CURL',
  primaryMuscle: 'BICEPS',
  secondaryMuscles: ['FOREARMS'],
  equipment: 'DUMBBELL',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 8, high: 15 },
  guide: {
    depth: 'FULL',
    steps: [
      'Stand with the feet hip width, dumbbells hanging at your sides, palms facing your thighs.',
      'Set the upper arms vertical against your ribs and stack the ribs over the hips so the torso has nowhere to swing.',
      'Curl both arms at once by bending the elbows, turning the palms up as the forearms rise.',
      'Reach full supination, little finger higher than the thumb, before the forearm gets to horizontal.',
      'Finish when the forearm passes vertical, just before the elbows would start to travel forward.',
      'Lower under control until the elbows are completely straight and the palms have turned back in.',
    ],
    cues: [
      {
        label: 'Elbow position',
        text: 'Elbows stay beside your ribs. Swinging them forward at the top adds shoulder flexion, which shortens the biceps and parks the dumbbell over the elbow where it weighs nothing.',
      },
      {
        label: 'Supination',
        text: 'Turn the palm fully up as you curl. The biceps supinates the forearm as well as bending the elbow, and a supinated grip drives more biceps activity than a neutral or palms-down one.',
      },
      {
        label: 'Resistance curve',
        text: 'A dumbbell fights you most with the forearm horizontal, around 90° of elbow bend. Slow down through that stretch rather than throwing the arm past it.',
      },
      {
        label: 'Bottom of the range',
        text: 'Straighten the arm fully between reps. There is almost no load down there, so it costs you nothing and it is the longest position the biceps sees.',
      },
      {
        label: 'Wrist',
        text: 'Knuckles in line with the forearm, not curled toward you. A curled wrist hands the finish of the rep to the forearm flexors.',
      },
    ],
    commonMistakes: [
      {
        label: 'Rocking the hips or leaning back to start each rep',
        why: 'Momentum carries the dumbbell through the horizontal-forearm position, which is the exact part of the range the biceps was there to work.',
        fix: 'Put your back against an upright so the torso has nothing left to give, and let both bells hang dead still before each rep. If they still swing first, take a lighter pair.',
      },
      {
        label: 'Lifting the elbows at the top to squeeze harder',
        why: 'The last third becomes a front raise. The biceps feels tight because it is short, not because it is loaded.',
        fix: 'End the rep when the forearm passes vertical and the elbow is still under the shoulder.',
      },
      {
        label: 'Bouncing out of a half-extended bottom position',
        why: 'You lose the longest position of the muscle and shorten every rep at the end where the range is free.',
        fix: 'Pause with the arms fully straight for a beat before the next rep.',
      },
    ],
  },
}

export default exercise
