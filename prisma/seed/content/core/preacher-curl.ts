import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'preacher-curl',
  name: 'Preacher curl',
  movementPattern: 'CURL_STRETCH',
  primaryMuscle: 'BICEPS',
  secondaryMuscles: ['FOREARMS'],
  equipment: 'MACHINE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 10, high: 15 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Seat height',
        text: 'Raise the seat until your armpits sit against the top edge of the pad and your chest touches it. Sit too low and you spend the set sliding up the pad with your shoulders rolling forward.',
      },
      {
        label: 'Bottom of the range',
        text: 'The pad angle keeps real load on the biceps near full extension, which is the whole reason this exists — on a standard angled pad the peak is actually a little above the bottom, where the forearm passes horizontal, but the bottom is still loaded in a way a standing curl never is. Lower under control to a straight arm and stop there, rather than dropping into a locked, hyperextended elbow under load.',
      },
      {
        label: 'Top of the range',
        text: 'Once the forearm passes vertical the resistance falls away to almost nothing. There is no squeeze worth chasing up there, so turn the rep around and go back to the part that is loaded.',
      },
      {
        label: 'Arm position trade-off',
        text: 'Your upper arms rest forward on the pad, so the biceps long head is shortened at the shoulder and never reaches the stretch an arm hanging behind you gets. What you buy is high tension near full extension, the part of the range a standing curl gives away.',
      },
    ],
  },
}

export default exercise
