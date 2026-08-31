import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'barbell-row',
  name: 'Barbell row',
  movementPattern: 'HORIZONTAL_PULL',
  primaryMuscle: 'BACK',
  secondaryMuscles: ['BICEPS', 'REAR_DELT', 'LOWER_BACK'],
  equipment: 'BARBELL',
  fatigueCost: 3,
  isUnilateral: false,
  defaultRepRange: { low: 6, high: 10 },
  guide: {
    depth: 'FULL',
    steps: [
      'Bar over the midfoot, feet about hip width. Take a pronated grip just outside your legs.',
      'Stand the bar up, then push the hips back with soft knees until the torso sits thirty to forty-five degrees above horizontal.',
      'Let the bar hang at knee height with straight arms, shins near vertical, weight through the midfoot.',
      'Big breath into the belly and brace all the way round. The torso angle you set here does not move again.',
      'Pull the bar into your lower ribs, elbows travelling back past your torso rather than out to the sides.',
      'Lower until the arms are straight and the shoulder blades slide forward a little, hips still back.',
    ],
    cues: [
      {
        label: 'Torso angle',
        text: 'Thirty to forty-five degrees above horizontal. Nearer parallel gets more upper back and rear delt but loads the lower back harder; more upright is easier to hold and takes work off the target. Coaches disagree on the number, not on the rule: pick one and hold it.',
      },
      {
        label: 'Hips stay back',
        text: 'If your chest rises as the bar comes up, the hip extensors moved the weight. The only angles that should change in a rep are at the shoulder and the elbow.',
      },
      {
        label: 'Contact point',
        text: 'Bar to the lower ribs with the elbows close to your sides biases the lats. Bar to the sternum with the elbows out around forty-five degrees biases the upper back and rear delts. They are two different lifts, so choose one.',
      },
      {
        label: 'Brace',
        text: 'Of the common rowing variations this one puts the largest load on the lumbar spine, because your whole torso is a lever held out over the hips. Hold the breath and let the spine sit still while the arms work.',
      },
      {
        label: 'Bottom of the rep',
        text: 'Straighten the arms fully and let the shoulder blades come apart. Cutting the bottom short keeps the lats from ever reaching length under load.',
      },
      {
        label: 'Grip width',
        text: 'Just outside your legs. Going wider abducts the arms and drags the work toward the rear delts whether you intended that or not.',
      },
    ],
    commonMistakes: [
      {
        label: 'Standing up with the bar',
        why: 'Unhinging is hip extension, so the glutes and hamstrings move the load and the bar covers less distance with the back under tension.',
        fix: 'Lighten the bar and stare at a spot on the floor a metre or two ahead. If the spot moves, the row moved.',
      },
      {
        label: 'Lower back rounding on the last reps',
        why: 'It usually means the erectors quit before the back muscles you were aiming at, so the set ends on the wrong limit. Lifting with a rounded back is not the guaranteed injury it is often billed as, but it is a sign the position is no longer yours to hold.',
        fix: 'Raise the torso ten degrees to shorten the lever, and reset the breath and brace before each pull.',
      },
      {
        label: 'Shrugging the bar up',
        why: 'The shoulders climb toward the ears and the elbows stop travelling back, so the traps take a pull the lats and mid-back were meant to do.',
        fix: 'Keep the shoulders away from your ears and think about finishing with the elbows behind your ribs.',
      },
      {
        label: 'Bouncing the bar off the floor',
        why: 'Rebound from the plates carries the bar through the hardest part of the pull, and the load lands again on a torso that has just let go of its brace.',
        fix: 'If you row from the floor, come to a full stop and rebrace each time. Otherwise keep the bar hanging at knee height between reps.',
      },
    ],
  },
}

export default exercise
