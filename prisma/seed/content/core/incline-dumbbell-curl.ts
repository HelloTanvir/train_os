import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'incline-dumbbell-curl',
  name: 'Incline dumbbell curl',
  movementPattern: 'CURL_STRETCH',
  primaryMuscle: 'BICEPS',
  secondaryMuscles: ['FOREARMS'],
  equipment: 'DUMBBELL',
  fatigueCost: 1,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 10, high: 15 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the bench between 45° and 60°. Flatter puts the arm further behind you and deepens the stretch.',
      'Sit back with the head, upper back and shoulder blades all on the pad, feet flat on the floor.',
      'Let both arms hang straight down behind the line of your torso, palms facing forward.',
      'Pin the back of each shoulder into the pad so the arm cannot swing forward to find an easier position.',
      'Curl by bending the elbows only, keeping the upper arms hanging where they started.',
      'Stop when the forearm reaches vertical, then lower all the way back to a dead straight arm.',
    ],
    cues: [
      {
        label: 'Bench angle',
        text: 'Between 45° and 60°. Flatter means more shoulder extension and a harder bottom position, steeper is easier on the shoulder but gives away the stretch that makes this different.',
      },
      {
        label: 'Shoulder position',
        text: 'The upper arm stays behind your torso for the whole set. The biceps long head crosses the shoulder, so that backward arm position is what holds it long.',
      },
      {
        label: 'Shoulder blades',
        text: 'Both shoulders stay flat on the pad. If one rolls forward at the bottom, the arm has quietly come back under your body and the stretch is gone.',
      },
      {
        label: 'Bottom of the range',
        text: 'Let the arm hang completely straight between reps and take the stretch deliberately rather than dropping into it.',
      },
      {
        label: 'Supination',
        text: 'Palms face forward from the bottom and stay there. There is no room here to turn the wrist mid-rep the way there is with the arm at your side.',
      },
      {
        label: 'Load',
        text: 'Expect noticeably lighter dumbbells than a standing curl. The position removes the swing and loads the part of the range you usually skip.',
      },
    ],
    commonMistakes: [
      {
        label: 'Shoulders rolling forward off the pad at the bottom',
        why: 'The shoulder flexes, the arm comes back under your body, and the stretched position that justifies the incline disappears.',
        fix: 'Drive the back of both shoulders into the pad and treat the elbow as fixed behind the torso. Lighten the load until it stays there.',
      },
      {
        label: 'Setting the bench nearly upright',
        why: 'At 80° or steeper the arm hangs beside the torso, the shoulder is barely extended, and the extra range is gone.',
        fix: 'Drop the backrest to 45° to 60° and re-test how the bottom position feels before adding weight.',
      },
      {
        label: 'Shrugging or hitching to start the rep',
        why: 'The bottom is the hardest point here, so the body borrows from the traps to get past it and the biceps skips its longest position.',
        fix: 'Keep the shoulders down and begin the rep from a still, straight arm. If nothing moves, the dumbbells are too heavy.',
      },
    ],
  },
}

export default exercise
