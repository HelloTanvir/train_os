import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'lying-leg-curl',
  name: 'Lying leg curl',
  movementPattern: 'KNEE_FLEXION',
  primaryMuscle: 'HAMSTRINGS',
  secondaryMuscles: ['CALVES'],
  equipment: 'MACHINE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 8, high: 15 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the ankle roller so it will sit across the back of your ankles, just above the heels.',
      'Lie face down and slide up or down until your kneecaps clear the end of the pad and your knee joints line up with the pivot the roller arm swings around.',
      'On a bench with a bend in it, put your hips in the bend rather than on the flat, so your torso is supported and the hips cannot rock.',
      'Take the handles, pull down on them, and press the front of your hips into the pad.',
      'Curl the heels toward your backside until the knees are fully bent, keeping the hips pinned.',
      'Return until the knees are almost straight and the hamstrings pull, stopping just before the stack touches down.',
    ],
    cues: [
      {
        label: 'Roller position',
        text: 'Just above the heels. Slid up the calf it shortens the lever, so the same pin setting becomes a lighter set without you noticing.',
      },
      {
        label: 'Knee alignment',
        text: 'Kneecaps just past the end of the pad, knee joint in line with the axis the arm rotates on. Set forward or back of it, the roller saws up and down your leg and the knee takes the mismatch sideways.',
      },
      {
        label: 'Hips pinned',
        text: 'Press the front of your hips down and hold them there. Hips rising is the rep ending, not the rep continuing.',
      },
      {
        label: 'Bottom position',
        text: 'Finish the return with the knees very nearly locked and the plates still hanging clear of their rest. Face down, your hip is already extended and the hamstring is slack at that end, so the knee is the only joint left that can lengthen it — cut the bottom here and the muscle never reaches length at either end.',
      },
      {
        label: 'Ankle position',
        text: 'Toes pointed or pulled up, your choice. Ankle angle changes how much your calves can help, but in training studies it changed neither hamstring activity nor hamstring growth. Pick one and hold it through the set.',
      },
    ],
    commonMistakes: [
      {
        label: 'Hips lifting off the pad as you curl',
        why: 'Bending at the hip buys extra roller travel without the knee flexing any further, so the top half of the rep comes from your lower back and hip flexors rather than the hamstrings.',
        fix: 'Take weight off the pin, drive the hips down into the pad, and end the rep at the point where they want to lift.',
      },
      {
        label: 'Cutting the return short',
        why: 'Stopping halfway down keeps the hamstrings in their shortened range, which is the part of the curl that does the least for size, and usually means the stack is bouncing on its rest.',
        fix: 'Lower until the knees are nearly straight, feel the pull, and reverse from there with the plates still off the stack.',
      },
      {
        label: 'Kneeling on the pad rather than past it',
        why: 'With the knee behind the pivot, the machine and your leg rotate around different points, so the roller drags along your shin and the load twists the joint instead of curling it.',
        fix: 'Shuffle down until your kneecaps hang just off the end of the pad before your first rep.',
      },
    ],
  },
}

export default exercise
