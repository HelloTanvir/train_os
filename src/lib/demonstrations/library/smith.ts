import type { Demonstration } from '../draw'
import { barbell, pad } from '../gear'
import { point, shift } from '../body'
import { side, type SideLift } from '../pose'
import { barOnBack, chair, handsOnBackBar, mat, rails, bar, SEATED } from '../setups'
import { legRaise } from './abs'
import { STIFF, calfRaise, hinge, splitSquat, squat } from './legs'
import { benchPress, overheadPress } from './presses'
import { BENT_OVER, bentRow } from './pulls'

/** A bar that can only go straight up and down, so the hand keeps its place across the picture. */
const pressAt = (
  bench: 'flat' | 'incline' | 'decline',
  x: number,
  heights: readonly [number, number],
  extra: Omit<Partial<SideLift>, 'gear'> = {},
) =>
  benchPress(bench, {
    low: [0, 0],
    gear: [rails(x), bar()],
    arm: { hand: [x, heights], upperLength: [18.6, 14, 12] },
    ...extra,
  })
const DECLINED = pressAt('decline', 2, [-69, -48.6])

export const SMITH: Record<string, Demonstration> = {
  'smith-machine-bench-press': pressAt('flat', 6, [-64.6, -42]),
  'smith-machine-close-grip-bench-press': pressAt('flat', 9, [-63.6, -42], {
    works: ['TRICEPS'],
    arm: { hand: [9, [-63.6, -42]] },
  }),
  'decline-smith-press': DECLINED,
  'smith-machine-decline-press': DECLINED,
  'smith-machine-incline-bench-press': pressAt('incline', -4, [-79, -49.4], {
    view: { width: 190, centre: 4 },
  }),
  'smith-machine-overhead-shoulder-press': overheadPress(SEATED, [chair(0), rails(0), bar()], {
    arm: { on: 'shoulder', hand: [8, [-4, -34]], upperLength: [13, 14, 18.6] },
  }),
  'smith-machine-squat': squat('back', { gear: [rails(4)] }),
  'smith-machine-pistol-squat': squat('back', {
    shin: 36,
    thigh: 104,
    gear: [rails(4)],
    farLeg: { thigh: [164, 80], shin: [170, 82] },
  }),
  'smith-single-leg-split-squat': splitSquat(
    handsOnBackBar,
    [
      rails(-7),
      () => ({
        back: [pad(point(-50, -19.4), point(-28, -19.4)), pad(point(-39, -18), point(-39, -2))],
      }),
      barOnBack,
    ],
    {
      legs: {
        hip: [
          [-5, -6],
          [-50, -30],
        ],
        ankle: [12, -4],
      },
      farLeg: { ankle: [-36, -26], foot: 172 },
      lean: [6, 8],
    },
  ),
  'smith-machine-bent-over-row': bentRow([0, 0], [rails(6), bar()], {
    legs: BENT_OVER,
    arm: { hand: [6, [-31.4, -51]] },
    view: { width: 190, centre: 2 },
  }),
  'smith-machine-stiff-legged-deadlift': hinge({ ...STIFF, x: [7, 7] }, [rails(7), bar()], {
    tempo: { out: 1.2, back: 1.8 },
  }),
  'smith-machine-calf-raise': calfRaise(handsOnBackBar, [rails(-4), barOnBack]),
  // The heels stay on the edge and the toes come up.
  'smith-machine-reverse-calf-raises': side({
    works: ['CALVES'],
    legs: { stand: [0, -11], shin: 3, thigh: -2 },
    foot: [26, -30],
    lean: 1,
    arm: handsOnBackBar,
    view: { width: 200 },
    gear: [rails(-3), () => ({ back: [pad(point(-5, -3.6), point(0, -3.6), 7)] }), barOnBack],
  }),
  'smith-machine-leg-press': side({
    works: ['QUADS', 'GLUTES'],
    legs: { hip: [8, -6], ankle: [11, [-31, -54]] },
    foot: 180,
    lean: -90,
    arm: { upper: 94, fore: 91 },
    view: { width: 190 },
    gear: [mat(-38, 14), rails(9), ({ ankle }) => ({ front: [barbell(shift(ankle, -2, -6))] })],
  }),
  'smith-machine-hip-raise': legRaise(0, 0, [-90, -116], {
    legs: { shoulder: [-2, -32.5], ankle: [26, [-79, -84.5]] },
    foot: 180,
    arm: { on: 'head', hand: [2, -4], fold: -1, upperLength: 12, foreLength: 11 },
    gear: [
      () => ({
        back: [
          pad(point(-16, -24.2), point(36, -24.2)),
          pad(point(-14, -20), point(-14, -2), 2.6),
          pad(point(30, -20), point(30, -2), 2.6),
        ],
      }),
      rails(24),
      ({ ankle }) => ({ front: [barbell(shift(ankle, -2, -6))] }),
    ],
    view: { width: 190, centre: 12 },
  }),
}
