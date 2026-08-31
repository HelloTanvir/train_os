import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'cable-face-pull',
  name: 'Cable face pull',
  movementPattern: 'REAR_DELT',
  primaryMuscle: 'REAR_DELT',
  secondaryMuscles: ['TRAPS'],
  equipment: 'CABLE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 12, high: 20 },
  guide: {
    depth: 'FULL',
    steps: [
      'Clip a rope to a pulley set between chin and eye height, so the cable runs roughly level to your hands.',
      'Take one end in each hand with the palms up or facing each other, thumbs pointing back.',
      'Step back until the plates lift and your arms are straight out in front, staggered stance, weight balanced.',
      'Let the shoulders reach forward at the start so the rear delts begin lengthened.',
      'Pull the rope towards your eyes by driving the elbows out and back, keeping the upper arms level with your shoulders.',
      'Finish with the hands beside your ears and the rope ends pulled apart, then return the whole way to straight arms.',
    ],
    cues: [
      {
        label: 'Elbow height',
        text: 'Upper arms stay level with the shoulders through the pull. Let the elbows drop toward the ribs and the movement becomes shoulder extension, which the lats and mid traps will happily take over.',
      },
      {
        label: 'Elbow direction',
        text: 'Aim the elbows wide and only then back. Moving the upper arm away from the midline is what the rear delt does; pulling it straight back is a row.',
      },
      {
        label: 'Grip and rotation',
        text: 'Palms up or neutral. In horizontal abduction a neutral grip produces more posterior deltoid activity than a pronated one, and the external rotation stops the rear delt fighting your internal rotators for the last few inches.',
      },
      {
        label: 'Elbow angle',
        text: 'Keep the elbow only moderately bent. Folding the arm tight shortens the lever and turns the rep into scapular retraction, which is rhomboid and mid trap work.',
      },
      {
        label: 'Cable height trade-off',
        text: 'Face height keeps the line of pull on the rear delt. Above eye level pulls in the lower traps and starts to resemble a pulldown; below chest height shifts it toward the side delt and upper traps. Coaches pick different points on that range, so choose the one that matches what you want working.',
      },
      {
        label: 'Load ceiling',
        text: 'The rear delt is small and the arm is a long lever. If the torso has to swing to move the stack, the stack has already outgrown the muscle.',
      },
    ],
    commonMistakes: [
      {
        label: 'The elbows sink and it turns into a row',
        why: 'With the upper arm below shoulder height the shoulder is extending rather than abducting horizontally, so the lats and rhomboids do the work and the rear delt is along for the ride.',
        fix: 'Raise the pulley to face height, cut the load, and start the set by driving the elbows up and out before you think about pulling back.',
      },
      {
        label: 'Head juts forward to meet the rope',
        why: 'It fakes range. The hands have not travelled any further, your head simply moved to them, and the neck extensors finish the set sore.',
        fix: 'Keep the head stacked over the ribs and judge the rep by whether the hands finish beside your ears.',
      },
      {
        label: 'Leading with a hard shoulder blade squeeze',
        why: 'Retraction is mid trap and rhomboid. Lead with it and the scapulae hit their end range before the upper arms have travelled, so the rear delt never shortens under load.',
        fix: 'Think of the hands moving apart and past your ears. Let the shoulder blades come along rather than starting the rep.',
      },
      {
        label: 'Stopping short at the front',
        why: 'Cutting the return leaves out the lengthened position, where the rear delt is under the most tension on this lift.',
        fix: 'Let the arms straighten fully and the shoulders reach forward each rep, under control, before pulling again.',
      },
    ],
  },
}

export default exercise
