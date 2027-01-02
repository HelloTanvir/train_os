import type { Muscle } from '@/lib/validation/domain'
import type { Part } from './body'

/** Seconds. A rep waits at each end and spends longer on the way down. */
interface Tempo {
  out: number
  back: number
}

/** The rep starts by lowering: a squat, a press off the chest. */
export const LOWERING_FIRST: Tempo = { out: 1.8, back: 1.1 }
/** The rep starts by lifting: a curl, a row. */
export const LIFTING_FIRST: Tempo = { out: 1.1, back: 1.8 }
const PAUSE = 0.35

export interface Demonstration {
  /** Drawn in yellow. */
  works: readonly Muscle[]
  tempo: Tempo
  /** A movement that goes round, such as pedalling, never turns back: the seconds for one turn. */
  cycle?: number
  /** How many poses are worked out along the rep. More for one that goes through many positions. */
  steps?: number
  /** How much is in the picture: its width, and the x its middle is on. */
  view?: { width: number; centre?: number }
  /** Every part, back to front, at a point in the rep: 0 where it starts, 1 where it turns. */
  scene: (progress: number, works: readonly Muscle[]) => Part[]
}

/** Poses worked out along the rep. The browser fills in between them. */
export const STEPS = 12

const round = (value: number, digits = 1) => Number(value.toFixed(digits))

const placed = ({ at, stretch }: Part, turn: number) =>
  `translate(${round(at.x)}px,${round(at.y)}px)rotate(${round(turn)}deg)scaleX(${round(stretch, 3)})`

/** Keeps each angle within half a turn of the last, so a limb never spins the long way round. */
function unwound(turns: readonly number[]): number[] {
  const result: number[] = []
  for (const turn of turns) {
    const last = result.at(-1) ?? turn
    result.push(turn + Math.round((last - turn) / 360) * 360)
  }
  return result
}

/**
 * Draws an exercise as a looping SVG that needs no script.
 *
 * It is shown with an <img>, where an SVG is not told that the viewer asked for less motion, so
 * the page asks for `#still` instead: the same file, stopped at the hard end of the rep.
 */
export function draw(demonstration: Demonstration): string {
  const { scene, works, tempo, cycle, steps = STEPS, view } = demonstration
  const alongTheRep = Array.from({ length: steps + 1 }, (_, index) => index / steps)
  const length = cycle ?? PAUSE + tempo.out + PAUSE + tempo.back
  const percent = (seconds: number) => `${round((seconds / length) * 100)}%`
  /** When the rep passes this point, going out and coming back, slowing down at both ends. */
  const moments = (progress: number) => {
    if (cycle) return `${round(progress * 100)}%`
    const eased = Math.acos(1 - 2 * progress) / Math.PI
    const out = percent(PAUSE + eased * tempo.out)
    const back = percent(PAUSE + tempo.out + PAUSE + (1 - eased) * tempo.back)
    return progress === 0 ? `0%,${out},${back}` : `${out},${back}`
  }

  const scenes = alongTheRep.map((progress) => scene(progress, works))
  const styles: string[] = []
  const body = (scenes[0] ?? []).map((part, index) => {
    const poses = scenes.flatMap((parts) => parts[index] ?? [])
    const turns = unwound(poses.map((pose) => pose.turn))
    const places = poses.map((pose, at) => placed(pose, turns[at] ?? pose.turn))
    const last = places.at(-1)

    if (new Set(places).size === 1) return `<g style="transform:${last}">${part.svg}</g>`

    const name = `m${index}`
    const keyframes = places.map(
      (place, at) => `${moments(alongTheRep[at] ?? 0)}{transform:${place}}`,
    )
    styles.push(
      `@keyframes ${name}{${keyframes.join('')}}`,
      `.${name}{transform:${last};animation:${name} ${round(length, 2)}s linear infinite}`,
    )
    return `<g class="${name}">${part.svg}</g>`
  })

  const { width, centre = 0 } = { width: 190, ...view }
  const height = width * (10 / 16)
  const left = centre - width / 2
  const top = 3 - height
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" id="still" viewBox="${left} ${top} ${width} ${height}">`,
    `<style>${styles.join('')}#still:target *{animation:none}</style>`,
    `<path d="M${left} ${top}h${width}v${height}h${-width}Z" fill="#262019"/>`,
    `<path d="M${left} 0h${width}v3h${-width}Z" fill="#1d1916"/>`,
    `<path d="M${left} 0h${width}" stroke="#332b23" stroke-width=".8"/>`,
    ...body,
    '</svg>',
  ].join('')
}
