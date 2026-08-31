import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'seated-leg-curl',
  name: 'Seated leg curl',
  movementPattern: 'KNEE_FLEXION',
  primaryMuscle: 'HAMSTRINGS',
  secondaryMuscles: ['CALVES'],
  equipment: 'MACHINE',
  fatigueCost: 1,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 8, high: 15 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the back pad so that when you sit right back into it your hips are bent to about 90 degrees and your torso is upright.',
      'Adjust the seat depth until your knee joints line up with the pivot the roller arm swings around, with the backs of the knees just off the front of the seat.',
      'Set the ankle roller across the back of your ankles, just above the heels.',
      'Swing the thigh pad down and clamp it tight over the lower thighs, above the knee.',
      'Take the handles, pull down on them to lock your hips into the seat, and curl the heels down and under until the knees are fully bent.',
      'Return until the knees are almost straight and the hamstrings are under a hard stretch, stopping short of letting the stack touch down.',
    ],
    cues: [
      {
        label: 'Hip angle',
        text: 'Sit upright with the hips bent to about a right angle. That hip flexion is the whole point of the seated position: it holds the hamstrings long across the hip while the knee does the work. In the one trial that compared the two directly, twelve weeks of seated curls grew the hamstrings roughly half again as much as lying curls — but only the heads that cross the hip, and it is a single study, so take the direction rather than the number.',
      },
      {
        label: 'Backrest angle',
        text: 'Every degree you lean back opens the hip and gives away that stretch. If your machine only offers a reclined back pad, sit forward off it instead — that adds hip flexion, at the cost of stability, so only do it if the thigh pad genuinely holds you down.',
      },
      {
        label: 'Thigh pad tight',
        text: 'Clamped down hard over the lower thighs. A loose pad lets your hips ride up on every rep, and the load quietly moves onto your lower back.',
      },
      {
        label: 'Knee alignment',
        text: 'Set the seat depth so the knee joint sits on the axis the arm swings around, then check it before you swing the thigh pad down. The pad clamps whatever alignment you started with, so a knee set forward of the axis stays forward of it for every rep and the roller grinds up your shin the whole way.',
      },
      {
        label: 'Bottom position',
        text: 'Let the knees come almost straight and keep tension there. The long end of the curl is where this lift earns its place, so do not shorten it to move a heavier pin.',
      },
    ],
    commonMistakes: [
      {
        label: 'Hips sliding up out of the seat',
        why: 'As the hips lift, the hip extends, which shortens the hamstrings at exactly the moment the knee is asking them to shorten too. You lose the stretch you sat down for and the pelvis rocking is what your lower back feels afterwards.',
        fix: 'Tighten the thigh pad, pull hard on the handles, and drop the load until you can finish the curl with your backside still flat in the seat.',
      },
      {
        label: 'Leaning back to move a heavier stack',
        why: 'Reclining shortens the hamstrings across the hip. The number on the machine goes up while the muscle works at the length that builds it least.',
        fix: 'Shoulders stay on the pad, hips at a right angle. If you cannot hold that position, the weight is the problem, not your back.',
      },
      {
        label: 'Stopping the return halfway',
        why: 'The last part of the return is where the hamstrings are longest and under the most passive tension. Skipping it keeps the whole set in the shortened range and leaves the stack resting between reps.',
        fix: 'Let the knees come nearly straight, keep the plates hanging, and start the next rep from that stretch.',
      },
    ],
  },
}

export default exercise
