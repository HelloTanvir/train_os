import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'hack-squat',
  name: 'Hack squat',
  movementPattern: 'SQUAT',
  primaryMuscle: 'QUADS',
  secondaryMuscles: ['GLUTES'],
  equipment: 'MACHINE',
  fatigueCost: 2,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 6, high: 12 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the shoulder pads so you stand under them with a small bend in the knees, then load the sled evenly on both sides.',
      'Step onto the platform and settle in: shoulders under the pads, hips pushed all the way back into the seat, lower back flat against the pad.',
      'Place your feet about shoulder width in the middle to lower half of the platform, toes turned out 15 to 30 degrees.',
      'Stand up to take the sled off the safeties and rotate the handles clear.',
      'Breathe in and brace hard enough that your lower back stays pinned, then lower the sled until the thighs pass parallel — as deep as you get before the hips start to lift off the pad.',
      'Push the whole foot into the platform and press back up, stopping a few degrees short of straight knees.',
    ],
    cues: [
      {
        label: 'Foot height',
        text: 'Lower on the platform lets the knees travel further forward, and knee travel is what puts the quads through range. Go as low as you can while the whole heel stays down. Higher up shortens the knee range and hands more of the work to the hips.',
      },
      {
        label: 'Back contact',
        text: 'Hips and lower back stay flat on the pad from the top of the rep to the bottom. That pad is the reason you can load the quads here without a torso holding itself up, so peeling off it gives the advantage straight back.',
      },
      {
        label: 'Depth',
        text: 'Past parallel, to the point just before the pelvis tucks. The bottom is where the quads are longest under load, and that stretched position is most of the reason to use this machine.',
      },
      {
        label: 'Knee path',
        text: 'Knees track out over the toes, along the line the feet are turned. The rails fix your torso, so a knee drifting inward has nothing to correct it and simply takes the force at an angle.',
      },
      {
        label: 'Bottom turnaround',
        text: 'Touch the bottom and reverse without a bounce. The sled arrives with momentum and the rails will carry it back out for you, which skips the hardest part of the range.',
      },
      {
        label: 'Lockout',
        text: 'Stop a few degrees short of straight. Locking out parks the sled on the knee joints and gives the quads a rest at the top of every rep.',
      },
    ],
    commonMistakes: [
      {
        label: 'Hips rolling up off the pad at the bottom',
        why: 'Below your usable depth the pelvis tips back and the extra range comes from the lower back rounding under the sled. None of it reaches the quads.',
        fix: 'Find the depth where the hips stay planted and make that your bottom. Setting the feet slightly lower on the platform also reduces how much hip flexion the bottom position asks for.',
      },
      {
        label: 'Heels peeling off the platform',
        why: 'The feet are too low for your ankle range, so the load rolls onto the balls of the feet and lands on the front of the knee.',
        fix: 'Move the feet up an inch or two, or widen the stance and turn the toes out further, until the whole foot stays down at depth.',
      },
      {
        label: 'Riding the pads with the hips high',
        why: 'Sitting with the hips forward of the seat leaves your lower back arched off the pad and holding the sled, and it costs you knee flexion at the bottom.',
        fix: 'Before you unrack, push the hips back until they and the lower back both touch, and reset that contact between reps if you feel it slip.',
      },
    ],
  },
}

export default exercise
