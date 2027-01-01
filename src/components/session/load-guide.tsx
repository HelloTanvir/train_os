'use client'

import { SegmentedField } from '@/components/program/choice-controls'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { warmupSets, type WarmupRamp } from '@/lib/program/warmup'
import { useBar } from '@/lib/session/use-bar'
import { suggestedSet, type LoggedSet, type SlotInput } from '@/lib/session/use-session-log'
import { BARS, platesFor } from '@/lib/training/plates'
import type { Unit } from '@/lib/validation/domain'

const LINE = 'text-dim block text-[11px] leading-[1.6]'
const NUMBERS = 'text-bone font-mono tabular-nums'

/**
 * What to load for the next set: the warm-up sets until the first working set is done, and for a
 * barbell the plates on each side.
 *
 * A guide only. Nothing here is ticked or logged, so it cannot reach volume, records or
 * progression, and it follows the number on screen without anything extra to type.
 */
export function LoadGuide({
  slot,
  sets,
  exerciseName,
  ramp,
}: {
  slot: SlotInput
  sets: readonly LoggedSet[]
  exerciseName: string
  ramp: WarmupRamp
}) {
  const { equipment, unit, gym } = slot
  const plates = gym?.plates
  const [bar, setBar] = useBar(slot.exerciseId, unit)

  const next = sets.findIndex((set) => !set.done)
  const row = sets[next]
  if (!row) return null

  const weight = Number(row.weight || suggestedSet(slot, sets, next).weight)
  if (!Number.isFinite(weight) || weight <= 0) return null

  const isBarbell = equipment === 'BARBELL'
  const started = sets.some((set) => set.done)
  const warmups = started ? [] : warmupSets(ramp, weight, { equipment, unit, gym, bar })
  if (!isBarbell && warmups.length === 0) return null

  const lines = (
    <>
      {warmups.length > 0 && (
        <span className={LINE}>
          Warm up{' '}
          <span className={NUMBERS}>
            {warmups.map((set) => `${set.weight} × ${set.reps}`).join(', ')}
          </span>
        </span>
      )}
      {isBarbell && (
        <span className={LINE}>
          Each side <span className={NUMBERS}>{describePlates(weight, bar, unit, plates)}</span>
          {' · '}
          <span className="underline decoration-dotted underline-offset-2">
            {bar} {unit.toLowerCase()} bar
          </span>
        </span>
      )}
    </>
  )

  if (!isBarbell) return <div className="mb-2">{lines}</div>

  return (
    <Sheet>
      <SheetTrigger className="mb-1 block w-full py-1 text-left">{lines}</SheetTrigger>

      <SheetContent
        side="bottom"
        className="bg-ink border-line max-h-[88%] overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="text-lg font-extrabold">Loading the bar</SheetTitle>
          <SheetDescription className="text-dim text-xs">
            {exerciseName}. Weights include the bar, and plates are for each side.
          </SheetDescription>
        </SheetHeader>

        <div className="px-4 pb-8">
          <ul className="mb-4">
            {warmups.map((set) => (
              <PlateRow
                key={set.weight}
                label={`Warm up × ${set.reps}`}
                {...{ weight: set.weight, bar, unit, plates }}
              />
            ))}
            <PlateRow label={`Set ${next + 1}`} {...{ weight, bar, unit, plates }} />
          </ul>

          <SegmentedField
            legend={`Bar for this lift, in ${unit.toLowerCase()}`}
            name={`bar-${slot.slotId}`}
            options={BARS[unit]}
            value={bar}
            onChange={setBar}
          />
          <p className="text-faint text-[11px] leading-[1.5]">
            Remembered on this phone. An EZ bar is usually one of the lighter ones. Set the plates
            your gym has in Settings.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function PlateRow({
  label,
  weight,
  bar,
  unit,
  plates,
}: {
  label: string
  weight: number
  bar: number
  unit: Unit
  plates: readonly number[] | undefined
}) {
  return (
    <li className="border-line flex items-baseline gap-3 border-b py-2 text-[12.5px] last:border-b-0">
      <span className="text-dim w-24 flex-none">{label}</span>
      <b className="w-16 flex-none font-mono tabular-nums">
        {weight} {unit.toLowerCase()}
      </b>
      <span className="font-mono tabular-nums">{describePlates(weight, bar, unit, plates)}</span>
    </li>
  )
}

function describePlates(
  weight: number,
  bar: number,
  unit: Unit,
  sizes: readonly number[] | undefined,
): string {
  const load = platesFor(weight, bar, unit, sizes)
  if (!load) return 'lighter than the bar'

  const plates = load.perSide.length > 0 ? load.perSide.join(' + ') : 'no plates'
  return load.total === weight ? plates : `${plates} (makes ${load.total})`
}
