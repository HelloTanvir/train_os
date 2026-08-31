import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'barbell-back-squat',
  name: 'Barbell back squat',
  movementPattern: 'SQUAT',
  primaryMuscle: 'QUADS',
  secondaryMuscles: ['GLUTES', 'ADDUCTORS', 'LOWER_BACK'],
  equipment: 'BARBELL',
  fatigueCost: 3,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 5, high: 8 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the hooks at mid-chest height so you lift the bar out with your legs rather than on your toes.',
      'Step under the bar with your hands just outside the shoulders and squeeze the shoulder blades together to build a shelf of muscle for it to sit on.',
      'Stand up to clear the hooks, take two or three small steps back, and set your feet about shoulder width with the toes turned out 15 to 30 degrees.',
      'Take a big breath into the belly and brace 360° around your midsection like you are about to be punched.',
      'Unlock the hips and knees together and sit down between your legs until the hip crease passes below the top of the kneecap.',
      'Drive up with hips and chest rising at the same rate. Stand tall, then breathe and re-brace before the next rep.',
    ],
    cues: [
      {
        label: 'Bar placement',
        text: 'High bar sits on the traps just below the bony bump at the base of your neck. Low bar sits about an inch lower, across the rear delts. High bar keeps you upright and gives the knees more travel, so the quads take more of the work; low bar tips you further forward and hands work to the hips.',
      },
      {
        label: 'Stance width',
        text: 'Shoulder width, toes out 15 to 30 degrees, and the same every set. A narrower stance asks for more knee flexion and ankle range; a wider one raises measured glute and adductor activity. EMG has not shown a stance-width effect on the quads either way, so do not expect a narrow stance to buy you quad growth on its own.',
      },
      {
        label: 'Brace',
        text: 'Breathe into the belly, not the chest, then push out against your whole waistband and hold it for the rep. That pressure is what stops the ribcage folding forward as you come out of the bottom.',
      },
      {
        label: 'Knee path',
        text: 'Push the knees out along the line of the toes as you descend. Knees travelling forward past the toes is normal and is where the quads get loaded — the fault is knees that stay behind the toes, which turns the lift into a hinge.',
      },
      {
        label: 'Depth',
        text: 'Hip crease below the top of the kneecap. The quads, glutes and adductors are all longest down there and that is where most of the growth comes from. Stop at the depth your pelvis can hold neutral rather than chasing an inch you have to round the lower back to reach.',
      },
      {
        label: 'Bar path',
        text: 'The bar stays stacked over the midfoot from the first inch to the last. Heels feeling light means it has drifted forward; toes lifting means it has gone back.',
      },
    ],
    commonMistakes: [
      {
        label: 'Hips shoot up out of the bottom',
        why: 'The bar moves forward of the midfoot and the squat becomes a good morning, so the lower back holds the load the quads were meant to move.',
        fix: 'Out of the hole, drive the chest and the hips up at the same rate. The cue that usually does it is knees forward first, then stand.',
      },
      {
        label: 'Knees caving in on the way up',
        why: 'The knee leaves the line of the foot, so your push angles inward and you lose force at the point in the rep where you have least to spare.',
        fix: 'Screw both feet into the floor and drive the knees out toward the little toes from the instant you reverse.',
      },
      {
        label: 'Heels rising at the bottom',
        why: 'You have run out of ankle dorsiflexion, so weight rolls onto the forefoot and the bar leaves the midfoot. Depth and balance both go with it.',
        fix: 'Raise the heels — weightlifting shoes or a small wedge — which frees the knees to travel forward and keeps the torso upright. Widening the stance and turning the toes out further also buys range.',
      },
      {
        label: 'Depth shrinking as the bar gets heavier',
        why: 'The last few inches are the loaded stretch on the quads and adductors. Cut them and you keep all the fatigue and lose the part that drives the adaptation.',
        fix: 'Fix one depth, get someone to watch the hip crease or film from the side, and load only what lets you hit it every rep.',
      },
    ],
  },
}

export default exercise
