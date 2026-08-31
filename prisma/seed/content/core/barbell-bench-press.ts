import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'barbell-bench-press',
  name: 'Barbell bench press',
  movementPattern: 'HORIZONTAL_PRESS',
  primaryMuscle: 'CHEST',
  secondaryMuscles: ['TRICEPS', 'FRONT_DELT'],
  equipment: 'BARBELL',
  fatigueCost: 3,
  isUnilateral: false,
  defaultRepRange: { low: 5, high: 8 },
  guide: {
    depth: 'FULL',
    steps: [
      'Lie back with your eyes directly under the bar. Feet flat and planted, pulled back towards your hips as far as your hips will allow.',
      'Grip about one and a half times the width of your shoulders — for most people the little fingers land on or just inside the ring marks. Let the bar sit high in the palm so the wrist stacks over the forearm.',
      'Pull your shoulder blades back and down into the bench and hold them there. Chest up, a natural arch in the lower back, glutes staying on the bench.',
      'Unrack to a position over your shoulder joints, not over your face. Take a big breath and hold it.',
      'Lower to the lower chest or mid sternum with the elbows tucked to roughly 30 to 45 degrees from the torso, until the forearms are vertical. Touch, do not bounce.',
      'Drive your feet into the floor and press up and slightly back, finishing with straight elbows and the bar over the shoulder joints.',
    ],
    cues: [
      {
        label: 'Shoulder blades',
        text: 'Back and down into the bench before you unrack, and pinned there for every rep. That gives the press a solid base and stops the front of the shoulder taking the load at the bottom.',
      },
      {
        label: 'Grip width',
        text: 'Around one and a half times shoulder width. EMG work has not found a consistent pec difference across widths, but the triceps do measurably more at a narrow grip, and most lifters move 5 to 10% more weight at medium or wide than at narrow. Within that, pick the width that puts your forearms vertical at the bottom and leaves your shoulders comfortable.',
      },
      {
        label: 'Touch point',
        text: 'Grip width sets it: wider grips touch higher, narrower grips lower. If your forearms angle back towards your head at the bottom you are touching too high; if they angle towards your feet, too low.',
      },
      {
        label: 'Bar path',
        text: 'Down and slightly forward, up and slightly back over the shoulders. A dead vertical line either strands the bar out over your face or forces you to touch too high.',
      },
      {
        label: 'Leg drive',
        text: 'Push your feet back along the floor, as if trying to slide yourself towards the rack, rather than straight down. Straight down lifts the hips and turns the press into a decline.',
      },
      {
        label: 'The arch',
        text: 'A moderate arch from thoracic extension and retracted blades stabilises you and lets most lifters press more. An extreme arch keeps going and cuts the bottom of the range, which is where the pec is loaded at length — pick the trade you want from the set.',
      },
    ],
    commonMistakes: [
      {
        label: 'Elbows flared straight out to the sides',
        why: 'At 90 degrees the shoulder is abducted about as far as a press ever asks for, and the whole load runs through that one position every rep. Plenty of people bench flared without trouble, but if the front of your shoulder complains, this is the first thing to change.',
        fix: 'Tuck to 30 to 45 degrees and check the bottom position: forearms vertical from the front and the side.',
      },
      {
        label: 'Bouncing the bar off the chest',
        why: 'The ribcage and the stretch reflex give back some of the energy, so the pecs skip the hardest part of the rep. The weight on the bar also stops describing what you can press from a dead stop.',
        fix: 'Touch light enough that the bar does not change shape against you, hold for a beat, then press.',
      },
      {
        label: 'Shoulders rolling forward at lockout',
        why: 'Chasing the last inch by letting the blades come off the bench moves the load off the pec and onto the front of the joint, and you lose the stable base for the next rep.',
        fix: 'Keep the blades pinned and think about pressing yourself down into the bench rather than reaching the bar up.',
      },
      {
        label: 'Hips lifting off the bench',
        why: 'It shortens the range by tilting the torso, so the weight on the bar stops describing what you can actually press.',
        fix: 'Aim the leg drive backwards towards the rack and keep the glutes in contact. If the hips still rise, move the feet slightly further forward.',
      },
    ],
  },
}

export default exercise
