import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'leg-press',
  name: 'Leg press',
  movementPattern: 'SQUAT',
  primaryMuscle: 'QUADS',
  secondaryMuscles: ['GLUTES', 'ADDUCTORS'],
  equipment: 'MACHINE',
  fatigueCost: 2,
  isUnilateral: false,
  defaultRepRange: { low: 8, high: 15 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the backrest so your hips sit deep in the seat with the lower back flat against it, close enough that the knees are already bent before you start.',
      'Place your feet on the platform about shoulder width, level with the middle of it, toes turned out around 15 degrees.',
      'Press the sled up, swing the safety handles clear, and leave a small bend in the knees.',
      'Take a breath and brace so the pelvis stays flat on the pad, then lower the sled until the knees pass 90 degrees — as deep as you get before the lower back lifts.',
      'Drive through the middle of the foot and press back up, stopping a few degrees short of locking the knees.',
      'Set the safeties back before you climb out.',
    ],
    cues: [
      {
        label: 'Foot placement',
        text: 'Shoulder width, middle of the platform. EMG comparisons of high, low, wide and narrow placements found no meaningful difference in thigh muscle activity, so pick whichever lets you reach the most depth with the whole foot down.',
      },
      {
        label: 'Depth',
        text: 'How far the knee bends is what decides how much quad you load here. Reviews that sort the evidence by knee angle rather than foot position land in the same place, so treat depth as the setting that matters and the rest as comfort.',
      },
      {
        label: 'Back contact',
        text: 'Glutes and lower back stay pressed into the pad the whole rep. The moment the pelvis rolls up, the extra range is your spine bending under a sled loaded heavier than anything you would put on your back.',
      },
      {
        label: 'Knee path',
        text: 'Knees follow the line the toes point. If they drift inside the feet as you press, narrow the stance until they stop.',
      },
      {
        label: 'Lockout',
        text: 'Stop just short of straight. Full lockout hands the sled to the knee joints and takes tension off the quads at the top.',
      },
      {
        label: 'Hand position',
        text: 'Hands on the side handles, not on your knees. Pushing on the knees adds help you cannot measure and blocks the last few inches of depth.',
      },
    ],
    commonMistakes: [
      {
        label: 'Going deeper than the hips allow',
        why: 'Past the point where the pelvis tucks, the extra range comes from the lumbar spine flexing under several times bodyweight. The quads get nothing out of it.',
        fix: 'Film one set from the side and find the frame where the lower back leaves the pad. Make the position just above it your bottom, and add range back only as it earns it.',
      },
      {
        label: 'Loading the sled and doing quarter reps',
        why: 'The leg press flatters you at short muscle lengths, so the plates go up while the range collapses. Stopping high skips the stretched position where most of the quad stimulus is.',
        fix: 'Decide the depth first, then load to that depth rather than the other way round.',
      },
      {
        label: 'Slamming into lockout',
        why: 'The knees snap straight, tension leaves the quads and the joint takes the whole sled in the same instant.',
        fix: 'Leave a visible bend in the knees at the top and turn straight back into the descent.',
      },
      {
        label: 'Heels lifting at the bottom',
        why: 'The feet are set too low, so at depth the pressure moves onto the balls of the feet and the front of the knee.',
        fix: 'Slide the feet up the platform until the whole foot stays flat all the way to the bottom.',
      },
    ],
  },
}

export default exercise
