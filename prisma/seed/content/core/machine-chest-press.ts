import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'machine-chest-press',
  name: 'Machine chest press',
  movementPattern: 'HORIZONTAL_PRESS',
  primaryMuscle: 'CHEST',
  secondaryMuscles: ['TRICEPS', 'FRONT_DELT'],
  equipment: 'MACHINE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 8, high: 12 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the seat so the handles line up with your lower chest, around nipple height. Raising the seat brings the handles lower relative to you, dropping it brings them higher.',
      'Sit back with your head, upper back and glutes against the pad, and pull your shoulder blades down and back into it.',
      'Plant your feet flat on the floor or the platform, knees near 90 degrees, so you are pressing from a fixed base rather than sliding up the seat.',
      'Take the handles with the wrist stacked over the forearm. If the machine offers two grips, use the one that leaves your elbow underneath your hand.',
      'Press out until the elbows are almost straight, keeping the blades against the pad rather than letting the shoulders travel forward with the handles.',
      'Return under control until you feel the chest lengthen, stopping a finger width before the plates touch down, then press again.',
    ],
    cues: [
      {
        label: 'Seat height',
        text: 'The one setting that decides what this trains. Handles at lower chest and the pecs press horizontally; handles up at collarbone height and you are pressing uphill with the front delts.',
      },
      {
        label: 'Back on the pad',
        text: 'The pad is your bench. Keep both shoulder blades touching it from first rep to last, because the moment they lift you lose the anchor the pec is pulling against.',
      },
      {
        label: 'Elbow path',
        text: 'The machine fixes where your hands go, not where your elbows go. Keep them around 45 degrees from the torso — winging them out to shoulder height loads the front of the joint at the deepest point.',
      },
      {
        label: 'End of the range',
        text: 'Nothing stops the handles the way a bar stops on your chest, so let them come back until the chest is under a real stretch. Stop the instant the shoulder starts rolling forward to find more.',
      },
      {
        label: 'Hand pressure',
        text: 'Drive through the heel of the hand, in line with the forearm. Squeezing with the fingers tips the wrist back and bleeds force into the grip.',
      },
    ],
    commonMistakes: [
      {
        label: 'Seat left too low',
        why: 'The handles end up near your shoulders, so the press travels up and out. The front delts take the work and the shoulder starts the rep at a higher angle of abduction than it needs.',
        fix: 'Raise the seat until the handles sit at lower chest and your upper arms are roughly parallel to the floor at the start.',
      },
      {
        label: 'Shoulders shrugging forward at lockout',
        why: 'Rolling the blades off the pad buys a couple of inches of travel that comes from the shoulder joint, not the pec, and the tension you spent the rep building falls off.',
        fix: 'Keep the blades pinned and end the press with the elbows nearly straight, no reaching.',
      },
      {
        label: 'Clunking the stack at the back of every rep',
        why: 'The plates land and the pec goes slack exactly where it should be under the most stretch, then each rep restarts as a jolt through a cold joint.',
        fix: 'Stop the return just short of contact and turn it around from there. If you cannot, the weight is doing the lowering for you.',
      },
    ],
  },
}

export default exercise
