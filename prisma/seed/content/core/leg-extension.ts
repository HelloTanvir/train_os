import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'leg-extension',
  name: 'Leg extension',
  movementPattern: 'KNEE_EXTENSION',
  primaryMuscle: 'QUADS',
  secondaryMuscles: [],
  equipment: 'MACHINE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 10, high: 15 },
  guide: {
    depth: 'FULL',
    steps: [
      'Recline the backrest as far as the machine allows. An open hip near 40° beats the 90° of a bolt-upright seat.',
      'Slide the seat so the back of your knee meets the front edge of the seat pad and your knee lines up with the machine pivot.',
      'Set the shin pad low, resting on the shin just above the ankle bones, not across the top of your foot.',
      'Set the start depth to at least 90° of knee flexion — deeper if the machine has the range.',
      'Take the handles and press your hips and lower back flat into the pad.',
      'Extend to straight without kicking, hold a beat, then lower under control to the start without resting the stack.',
    ],
    cues: [
      {
        label: 'Hip angle',
        text: 'Lean back into the pad rather than sitting upright. The rectus femoris crosses the hip, so an open hip lengthens it and it grows more from that position.',
      },
      {
        label: 'Knee pivot',
        text: 'Your knee axis sits over the machine axis. Set too far forward and the pad drags up your shin every rep while the load fights the joint instead of turning it.',
      },
      {
        label: 'Pad height',
        text: 'Just above the ankle bones. Slide it up the shin and you shorten the lever, so the plate number stops meaning anything.',
      },
      {
        label: 'Start depth',
        text: 'Begin from 90° of knee flexion or deeper. The stretched half of the range is where most of the growth comes from, and a short seat setting cuts exactly that half.',
      },
      {
        label: 'Hips down',
        text: 'Pull on the handles and keep your backside in the seat. The moment your hips lift you are levering the weight up with your torso, not extending your knees.',
      },
      {
        label: 'Top position',
        text: 'Extend to straight and pause there instead of snapping into it. Sources argue over whether the last few degrees are worth much — a controlled hold costs nothing, a kick buys nothing.',
      },
    ],
    commonMistakes: [
      {
        label: 'Rocking the torso to start each rep',
        why: 'The swing carries the bottom of the rep, so the quads get no tension in the stretched position that drives most of the growth.',
        fix: 'Grip the handles, pin your hips, and start every rep from a dead stop. Drop the weight until you can.',
      },
      {
        label: 'Starting from a shallow knee bend',
        why: 'Seat set too far forward leaves you beginning at 60° or 70° of flexion, training only the easy shortened half of the range.',
        fix: 'Slide the seat back until your knees hang past the pad edge and the start feels like a deep bend, then reset the load.',
      },
      {
        label: 'Kicking into lockout',
        why: 'Momentum covers the top third, and the leg arrives at end range fast against a hard stop — which is where knees complain.',
        fix: 'Take about a second to extend, hold straight for a beat, and lower at least as slowly as you lifted.',
      },
      {
        label: 'Letting the stack slam down',
        why: 'Dropping the last part of the lowering ends tension early and turns the eccentric, the half you can load hardest, into a free ride.',
        fix: 'Stop the plates just short of touching down and reverse from there.',
      },
    ],
  },
}

export default exercise
