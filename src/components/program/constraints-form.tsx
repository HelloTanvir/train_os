'use client'

import { useActionState, useMemo, useState } from 'react'
import { Button } from '@/components/ledger/button'
import { Card, CardLabel } from '@/components/ledger/card'
import { PillField, SegmentedField } from '@/components/program/choice-controls'
import { VolumeBars } from '@/components/program/volume-bars'
import { WeekView } from '@/components/program/week-view'
import { EXPERIENCE_LABEL } from '@/lib/program/experience'
import { carriedKey } from '@/lib/program/carry'
import type { MuscleBudget } from '@/lib/program/budget'
import type { CatalogueExercise } from '@/lib/program/catalogue'
import type { PreviousBlock } from '@/lib/program/compose'
import type { Constraints } from '@/lib/program/constraints'
import { generateProgramAction, type ActionResult } from '@/lib/program/actions'
import { generateProgram } from '@/lib/program/generate'
import { humanise } from '@/lib/format'
import {
  BUDGETED_MUSCLES,
  experienceSchema,
  PROGRAMMABLE_EQUIPMENT,
  type BudgetedMuscle,
  type ProgrammableEquipment,
} from '@/lib/validation/domain'

const DAYS = [3, 4, 5, 6] as const
const LENGTHS = [45, 60, 90] as const
const MAX_PRIORITIES = 2

const INITIAL: ActionResult = { error: null }

/**
 * The constraints, previewed live.
 *
 * The engine is pure with no I/O, so the same `generateProgram` that writes the block runs
 * here in the browser on every keystroke. Submitting sends only the constraints; the server
 * regenerates and persists. Because the engine is deterministic, what the user approved and
 * what gets written are the same plan — the preview is not an approximation of it.
 */
export function ConstraintsForm({
  catalogue,
  budgets,
  initial,
  replacing,
}: {
  catalogue: CatalogueExercise[]
  budgets: Record<BudgetedMuscle, MuscleBudget>
  initial: Constraints
  /** The active block, when there is one. The preview keeps its anchors and rotates the rest. */
  replacing?: { programId: string; block: PreviousBlock }
}) {
  const [daysPerWeek, setDaysPerWeek] = useState(initial.daysPerWeek)
  const [sessionMinutes, setSessionMinutes] = useState(initial.sessionMinutes)
  const [experience, setExperience] = useState(initial.experience)
  const [equipment, setEquipment] = useState<ProgrammableEquipment[]>([
    ...initial.availableEquipment,
  ])
  const [priorities, setPriorities] = useState<BudgetedMuscle[]>([...initial.priorityMuscles])
  const [state, formAction, pending] = useActionState(generateProgramAction, INITIAL)

  const constraints: Constraints = {
    daysPerWeek,
    sessionMinutes,
    availableEquipment: equipment.length > 0 ? equipment : ['BODYWEIGHT'],
    priorityMuscles: priorities,
    experience,
    excludedExerciseIds: initial.excludedExerciseIds,
  }

  const preview = useMemo(
    () => generateProgram({ constraints, catalogue, budgets, previous: replacing?.block }),
    // The constraints object is rebuilt every render, so the primitives are the real deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [daysPerWeek, sessionMinutes, experience, equipment, priorities, catalogue, budgets, replacing],
  )

  const toggleEquipment = (value: ProgrammableEquipment) =>
    setEquipment((current) =>
      current.includes(value) ? current.filter((item) => item !== value) : [...current, value],
    )

  const togglePriority = (value: BudgetedMuscle) =>
    setPriorities((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : current.length < MAX_PRIORITIES
          ? [...current, value]
          : current,
    )

  return (
    <form action={formAction}>
      <input type="hidden" name="previousProgramId" value={replacing?.programId ?? ''} />
      <input type="hidden" name="carriedSets" value={carriedKey(replacing?.block)} />
      {initial.excludedExerciseIds.map((id) => (
        <input key={id} type="hidden" name="excludedExerciseIds" value={id} />
      ))}

      <Card>
        <CardLabel>What the plan is built around</CardLabel>
        <div className="mt-3">
          <SegmentedField
            legend="Days you can train"
            name="daysPerWeek"
            options={DAYS}
            value={daysPerWeek}
            onChange={setDaysPerWeek}
          />
          <SegmentedField
            legend="Session length"
            name="sessionMinutes"
            options={LENGTHS}
            value={sessionMinutes}
            onChange={setSessionMinutes}
            format={(minutes) => `${minutes}m`}
          />
          <SegmentedField
            legend="How long you have lifted consistently"
            name="experience"
            options={experienceSchema.options}
            value={experience}
            onChange={setExperience}
            format={(level) => EXPERIENCE_LABEL[level]}
          />
          <PillField
            legend="Equipment you actually have"
            name="availableEquipment"
            options={PROGRAMMABLE_EQUIPMENT}
            selected={equipment}
            onToggle={toggleEquipment}
            format={humanise}
          />
          <PillField
            legend={`Priority muscles — ${MAX_PRIORITIES} at most`}
            name="priorityMuscles"
            options={BUDGETED_MUSCLES}
            selected={priorities}
            onToggle={togglePriority}
            format={humanise}
            isDisabled={(muscle) =>
              priorities.length >= MAX_PRIORITIES && !priorities.includes(muscle)
            }
          />
        </div>
      </Card>

      <Card>
        <CardLabel>Split chosen for you</CardLabel>
        <p className="mt-1.5 mb-1.5 text-lg font-extrabold">{preview.splitName}</p>
        <p className="text-dim text-[12.5px] leading-[1.55]">{preview.splitRationale}</p>
      </Card>

      <Card>
        <WeekView
          days={preview.days}
          restDays={7 - preview.days.length}
          minutesPerDay={preview.estimatedMinutesPerDay}
        />
      </Card>

      <Card>
        <VolumeBars ledger={preview.ledger} />
      </Card>

      <Card>
        <CardLabel>Engine notes</CardLabel>
        <ul className="mt-1.5 space-y-2">
          {preview.notes.map((note) => (
            <li key={note.text} className="text-dim text-[12.5px] leading-[1.55]">
              {note.text}
            </li>
          ))}
        </ul>
      </Card>

      <p className="text-warn mb-2 min-h-[16px] text-[11.5px]" role="status" aria-live="polite">
        {state.error}
      </p>

      <Button type="submit" disabled={pending}>
        {pending ? 'Building the block' : 'Build this block'}
      </Button>
    </form>
  )
}
