import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'weighted-pull-up',
  name: 'Weighted pull-up',
  movementPattern: 'VERTICAL_PULL',
  primaryMuscle: 'BACK',
  secondaryMuscles: ['BICEPS', 'REAR_DELT', 'FOREARMS'],
  equipment: 'BODYWEIGHT',
  fatigueCost: 2,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 5, high: 10 },
  guide: {
    depth: 'FULL',
    steps: [
      'Hang the plates from a dip belt so they sit under your hips, chain short enough that they clear the floor at full stretch. A weight vest swings less if the chain is a nuisance.',
      'Take a pronated grip a little outside shoulder width, thumbs wrapped around the bar.',
      'Hang with the arms straight and the shoulders allowed to travel up toward your ears.',
      'Cross the ankles behind you, squeeze the glutes and pull the ribs down so the body is one rigid piece.',
      'Start the rep by drawing the shoulder blades down and back, then drive the elbows toward your back pockets until the collarbones reach the bar.',
      'Lower until the elbows are straight and the shoulders rise again. Let the swing die before the next rep.',
    ],
    cues: [
      {
        label: 'Grip width',
        text: 'Slightly outside shoulder width. EMG comparisons of narrow against wide grips find lat activation is much the same either way, so a very wide grip buys nothing and costs you the bottom of the range.',
      },
      {
        label: 'Scapula first',
        text: 'Pull the shoulder blades down before the elbows bend. Lower trapezius fires first in a pull-up, and if you skip it the arms start the rep while you hang off the shoulder capsule.',
      },
      {
        label: 'Elbow path',
        text: 'Elbows go down and slightly back, close to the ribs, not out to the sides. The lat extends and adducts the shoulder, so elbows flaring wide turns the rep into elbow bend.',
      },
      {
        label: 'Body line',
        text: 'Ankles crossed and just in front of you, glutes tight, ribs down. Loose legs let the belt swing, and a swinging load makes the bottom of every rep a jerk.',
      },
      {
        label: 'Bottom position',
        text: 'Arms fully straight at the bottom of every rep. Added weight tempts you to stop around a right angle at the elbow, which cuts out exactly the range where the lat is longest and the load is heaviest.',
      },
      {
        label: 'Top position',
        text: 'Aim your collarbones at the bar with the neck neutral. Reaching with the chin buys height without the shoulder moving any further.',
      },
    ],
    commonMistakes: [
      {
        label: 'Kipping once the weight goes on',
        why: 'The hips throw the body up, so the lats get a shorter and lighter pull, and the loaded belt swings at the bottom where the shoulder has least support.',
        fix: 'Come to a dead stop at the hang before each rep. If you cannot start from still, take a plate off.',
      },
      {
        label: 'Craning the chin over the bar',
        why: 'Neck extension gains the last two inches without the shoulder joint travelling any further, so the top of the range never actually gets loaded.',
        fix: 'Chin tucked. Pull until the upper chest is close to the bar and judge the rep by the chest, not the head.',
      },
      {
        label: 'Stopping short at the bottom',
        why: 'The stretched position is where the moment arm is worst and the load is highest. Skipping it means the hardest part of the lift is the part you never trained.',
        fix: 'Lower until the elbows lock and the shoulders rise. Strip the belt back to a load that lets you do that.',
      },
      {
        label: 'Chain set too long',
        why: 'Plates hanging near the floor catch as you reach full stretch, and once they touch, the next pull starts with a lurch through a slack chain.',
        fix: 'Shorten the chain so the plates hang just below your hips and stay clear of the floor at the bottom.',
      },
    ],
  },
}

export default exercise
