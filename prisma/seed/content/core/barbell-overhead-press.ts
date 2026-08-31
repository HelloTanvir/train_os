import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'barbell-overhead-press',
  name: 'Standing overhead press',
  movementPattern: 'VERTICAL_PRESS',
  primaryMuscle: 'FRONT_DELT',
  secondaryMuscles: ['TRICEPS', 'TRAPS'],
  equipment: 'BARBELL',
  fatigueCost: 3,
  isUnilateral: false,
  defaultRepRange: { low: 5, high: 8 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the hooks at upper chest height so you unrack by standing up under the bar rather than reaching up for it.',
      'Take a grip about a hand width outside your deltoids, bar low in the palm and stacked over the forearm bones.',
      'Step under, rest the bar on your front delts and upper chest with the elbows slightly in front of it, stand up, and take one step back.',
      'Feet hip to shoulder width. Squeeze the glutes, pull the ribs down over the hips, take a big breath and brace.',
      'Pull the chin back and drive the bar straight up past your face.',
      'The moment the bar clears your forehead, push your head and chest through so it finishes over the middle of your feet with the elbows locked and the traps shrugged up.',
    ],
    cues: [
      {
        label: 'Grip width',
        text: 'About a hand width outside the deltoids. Wider and the forearms angle inward so force leaks sideways; narrower and the wrists fold while the triceps run out before the shoulders do.',
      },
      {
        label: 'Bar in the hand',
        text: 'Bar sitting in the heel of the palm, directly over the forearm, wrist only slightly extended. Up in the fingers it bends the wrist back and the bar ends up behind your pressing line before you have moved it.',
      },
      {
        label: 'Ribs and glutes',
        text: 'Glutes hard, ribs pulled down towards the hips. The bar can always be made to move by leaning away from it instead of pressing it, and a flaring ribcage is what that looks like.',
      },
      {
        label: 'Head path',
        text: 'The bar travels in a straight vertical line. Your head is what moves: chin back as the bar passes your face, head through the second it clears your forehead.',
      },
      {
        label: 'Lockout',
        text: 'Bar over the middle of your feet, biceps beside your ears, then shrug the traps up into it. If you can see the bar without raising your eyes, it is still in front of you and your shoulders are holding it rather than your skeleton.',
      },
      {
        label: 'Layback',
        text: 'A hip push at the start is standard and lets the upper chest contribute; coaches split on how much is acceptable. The line is where it comes from — hips travelling forward with the spine stacked is a position, the lower back arching is the lumbar spine doing shoulder work.',
      },
    ],
    commonMistakes: [
      {
        label: 'Pressing around your head instead of past it',
        why: 'The bar takes a curve out in front, which is a long lever on the shoulders through the sticking point — and the sticking point in a press sits low, right around eye and forehead level, so the two coincide.',
        fix: 'Tuck the chin hard as the press starts so the bar has a clear vertical line, then push the head through the instant it passes your forehead.',
      },
      {
        label: 'Finishing with an arched lower back',
        why: 'When shoulder flexion runs out, the lumbar spine supplies the rest. The bar reaches overhead by tipping the ribcage back, and the low back holds the weight at full extension.',
        fix: 'Set the glutes and pull the ribs down before you press, and hold both to the lockout. If the bar will not reach a stacked finish, overhead range is the limit, not strength.',
      },
      {
        label: 'Dipping the knees to start each rep',
        why: 'A knee dip is leg drive. It launches the bar through the hardest part of the range, so the shoulders never have to start the weight from a dead stop.',
        fix: 'Lock the knees and keep them locked for the whole rep. If the bar will not leave your chest without a dip, the load is above what your shoulders can start.',
      },
      {
        label: 'Wrists folded back under the bar',
        why: 'The bar sits behind the forearm, so every rep starts with the wrist bleeding off force and the bar drifting away from the line you want it on.',
        fix: 'Reset the bar deep into the heel of the palm, close the hand hard, and set the elbows just in front of the bar so the forearm points up at it.',
      },
    ],
  },
}

export default exercise
