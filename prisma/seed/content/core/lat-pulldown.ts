import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'lat-pulldown',
  name: 'Lat pulldown',
  movementPattern: 'VERTICAL_PULL',
  primaryMuscle: 'BACK',
  secondaryMuscles: ['BICEPS', 'REAR_DELT'],
  equipment: 'MACHINE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 8, high: 12 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the thigh pad snug on your legs with your feet flat on the floor. Any gap and the stack lifts you out of the seat.',
      'Stand up, take the bar with a pronated grip slightly outside shoulder width, then sit down under it.',
      'Sit tall and lean the torso back fifteen to thirty degrees from vertical. That angle stays put for the rest of the set.',
      'Start the pull by drawing the shoulder blades down, then drive the elbows toward the floor and slightly behind you.',
      'Stop with the bar at your collarbones, chest up, shoulders back.',
      'Let the bar rise until the arms are straight and the shoulder blades travel up with it, then pull again.',
    ],
    cues: [
      {
        label: 'Torso angle',
        text: 'Fifteen to thirty degrees of backward lean, held. It lines the cable up with the direction the lat pulls and gets the bar past your face. Sources disagree on the exact number, so pick one and keep it fixed.',
      },
      {
        label: 'Grip width',
        text: 'No more than about one and a half times shoulder width. Across pronated, neutral and supinated grips at narrow and wide widths, lat activation lands in much the same band — some studies edge pronated ahead of supinated, none find width matters much — so choose what your shoulders and wrists tolerate.',
      },
      {
        label: 'Elbow path',
        text: 'Drive the elbows down into your back pockets rather than pulling the bar down. The lat extends and adducts the shoulder; your hands are only hooks on the end of the chain.',
      },
      {
        label: 'Finish point',
        text: 'Bar to the collarbones. Past that the shoulders roll forward and the last inch comes from the biceps and rear delts.',
      },
      {
        label: 'Top of the rep',
        text: 'Let the shoulder blades ride up with the bar so the lat reaches full length. Pinning the scapulae down at the top only shortens the range you are training.',
      },
    ],
    commonMistakes: [
      {
        label: 'Leaning further back as the set goes on',
        why: 'Every extra degree of lean turns the pulldown into a row and lets the torso swing the stack, so the lat handles less of the weight rather than more.',
        fix: 'Set your lean before the first rep and hold a fixed point ahead of you. Drop the pin instead of the torso.',
      },
      {
        label: 'Pulling behind the neck',
        why: 'It pins the shoulders in full abduction and external rotation, their least stable position, and pushes the head forward. EMG shows nothing extra for the lat in return.',
        fix: 'Pull to the front with the torso leaned back to make room, bar finishing at the collarbones.',
      },
      {
        label: 'Elbows flaring out wide',
        why: 'The forearms angle outward instead of hanging straight under the bar, so a share of the pull becomes elbow bend and the lat loses its line to the cable.',
        fix: 'Keep the forearms vertical under your hands the whole way down, elbows tracking past your ribs.',
      },
      {
        label: 'Rising out of the seat at the top',
        why: 'The stack pulls your body up instead of the bar coming down, so the final stretch happens with the load lifting you rather than lengthening the lat.',
        fix: 'Tighten the thigh pad until it is firm on your legs and press your feet into the floor before the first rep.',
      },
    ],
  },
}

export default exercise
