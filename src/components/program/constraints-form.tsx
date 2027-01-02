'use client'

import { useActionState, useMemo, useState } from 'react'
import { Button } from '@/components/ledger/button'
import { Card, CardLabel } from '@/components/ledger/card'
import {
  PillField,
  PlanField,
  SegmentedField,
  WeekdayField,
} from '@/components/program/choice-controls'
import { WeekView } from '@/components/program/week-view'
import { WhyThisPlan } from '@/components/program/why-this-plan'
import { canChooseDropSets } from '@/lib/program/drop-sets'
import { EXPERIENCE_LABEL } from '@/lib/program/experience'
import { carriedKey } from '@/lib/program/carry'
import type { MuscleBudget } from '@/lib/program/budget'
import type { CatalogueExercise } from '@/lib/program/catalogue'
import type { PreviousBlock } from '@/lib/program/compose'
import type { Constraints } from '@/lib/program/constraints'
import { generateProgramAction, type ActionResult } from '@/lib/program/actions'
import { generateProgram } from '@/lib/program/generate'
import { canChoosePlan, daysOffered, PLANS } from '@/lib/program/plans'
import { canChooseTrisets } from '@/lib/program/supersets'
import { humanise } from '@/lib/format'
import {
  BUDGETED_MUSCLES,
  experienceSchema,
  PROGRAMMABLE_EQUIPMENT,
  type BudgetedMuscle,
  type Plan,
  type ProgrammableEquipment,
} from '@/lib/validation/domain'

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
  initialTrainingDays,
  replacing,
}: {
  catalogue: CatalogueExercise[]
  budgets: Record<BudgetedMuscle, MuscleBudget>
  initial: Constraints
  initialTrainingDays: number[]
  /** The active block, when there is one. The preview keeps its anchors and rotates the rest. */
  replacing?: { programId: string; block: PreviousBlock }
}) {
  const [chosenPlan, setChosenPlan] = useState(initial.plan)
  const [daysPerWeek, setDaysPerWeek] = useState(initial.daysPerWeek)
  const [trainingDays, setTrainingDays] = useState(
    initialTrainingDays.length === initial.daysPerWeek ? initialTrainingDays : [],
  )
  const [sessionMinutes, setSessionMinutes] = useState(initial.sessionMinutes)
  const [experience, setExperience] = useState(initial.experience)
  const [supersets, setSupersets] = useState(initial.supersets)
  const [trisets, setTrisets] = useState(initial.trisets)
  const [dropSets, setDropSets] = useState(initial.dropSets)
  const [equipment, setEquipment] = useState<ProgrammableEquipment[]>([
    ...initial.availableEquipment,
  ])
  const [priorities, setPriorities] = useState<BudgetedMuscle[]>([...initial.priorityMuscles])
  const [state, formAction, pending] = useActionState(generateProgramAction, INITIAL)

  const plan = canChoosePlan(chosenPlan, experience) ? chosenPlan : 'BALANCED'
  const { name: planName, focus } = PLANS[plan]
  const days = daysOffered(plan)

  const constraints: Constraints = {
    plan,
    daysPerWeek,
    sessionMinutes,
    availableEquipment: equipment.length > 0 ? equipment : ['BODYWEIGHT'],
    priorityMuscles: focus.length > 0 ? [] : priorities,
    experience,
    supersets,
    trisets: trisets && supersets && canChooseTrisets(experience),
    dropSets: dropSets && canChooseDropSets(experience),
    excludedExerciseIds: initial.excludedExerciseIds,
  }

  const preview = useMemo(
    () => generateProgram({ constraints, catalogue, budgets, previous: replacing?.block }),
    // The constraints object is rebuilt every render, so the primitives are the real deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      plan,
      daysPerWeek,
      sessionMinutes,
      experience,
      supersets,
      trisets,
      dropSets,
      equipment,
      priorities,
      catalogue,
      budgets,
      replacing,
    ],
  )

  const hasSomeDays = trainingDays.length > 0 && trainingDays.length < daysPerWeek

  const changeDaysPerWeek = (count: Constraints['daysPerWeek']) => {
    setDaysPerWeek(count)
    if (trainingDays.length > count) setTrainingDays([])
  }

  const changePlan = (next: Plan) => {
    setChosenPlan(next)
    const [fewest] = daysOffered(next)
    if (fewest && !daysOffered(next).includes(daysPerWeek)) changeDaysPerWeek(fewest)
  }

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
        <CardLabel>Choose a plan</CardLabel>
        <PlanField value={plan} experience={experience} onChange={changePlan} />
      </Card>

      <Card>
        <CardLabel>Your training</CardLabel>
        <div className="mt-3">
          <SegmentedField
            legend="Days a week"
            name="daysPerWeek"
            options={days}
            value={daysPerWeek}
            onChange={changeDaysPerWeek}
            hint={
              days.length === 1 &&
              `${planName} is laid out for ${daysPerWeek} days. Balanced takes 2 to 6.`
            }
          />
          <WeekdayField
            legend="Which days? (optional)"
            count={daysPerWeek}
            selected={trainingDays}
            onChange={setTrainingDays}
          />
          <SegmentedField
            legend="Time for each workout"
            name="sessionMinutes"
            options={LENGTHS}
            value={sessionMinutes}
            onChange={setSessionMinutes}
            format={(minutes) => `${minutes} min`}
          />
          <SegmentedField
            legend="How long you have lifted regularly"
            name="experience"
            options={experienceSchema.options}
            value={experience}
            onChange={setExperience}
            format={(level) => EXPERIENCE_LABEL[level]}
            hint={
              plan !== chosenPlan &&
              `${PLANS[chosenPlan].name} is for after your first 6 months, so this builds Balanced.`
            }
          />
          <SegmentedField
            legend="Supersets"
            name="supersets"
            options={['on', 'off']}
            value={supersets ? 'on' : 'off'}
            onChange={(choice) => setSupersets(choice === 'on')}
            format={humanise}
            hint="Two smaller lifts for different muscles, one set of each in turn. Without them, fewer lifts fit in the same time."
          />
          {supersets && canChooseTrisets(experience) && (
            <SegmentedField
              legend="Trisets"
              name="trisets"
              options={['on', 'off']}
              value={trisets ? 'on' : 'off'}
              onChange={(choice) => setTrisets(choice === 'on')}
              format={humanise}
              hint="Three small lifts for different muscles in turn, where a workout has three that go together. Feels harder than a superset and saves about the same time."
            />
          )}
          {canChooseDropSets(experience) && (
            <SegmentedField
              legend="Drop sets"
              name="dropSets"
              options={['on', 'off']}
              value={dropSets ? 'on' : 'off'}
              onChange={(choice) => setDropSets(choice === 'on')}
              format={humanise}
              hint="Up to two small lifts a day end with a lighter set and no rest, in weeks 3 to 5. Extra work in little time, not proven to build more muscle."
            />
          )}
          <PillField
            legend="Equipment you have"
            name="availableEquipment"
            options={PROGRAMMABLE_EQUIPMENT}
            selected={equipment}
            onToggle={toggleEquipment}
            format={humanise}
          />
          {focus.length === 0 && (
            <PillField
              legend={`Muscles to focus on, up to ${MAX_PRIORITIES} (optional)`}
              name="priorityMuscles"
              options={BUDGETED_MUSCLES}
              selected={priorities}
              onToggle={togglePriority}
              format={humanise}
              isDisabled={(muscle) =>
                priorities.length >= MAX_PRIORITIES && !priorities.includes(muscle)
              }
            />
          )}
        </div>
      </Card>

      <p className="text-warn mb-2 text-[11.5px] empty:hidden" role="status" aria-live="polite">
        {hasSomeDays ? `Pick ${daysPerWeek} training days, or leave them all empty.` : state.error}
      </p>

      <Button type="submit" disabled={pending || hasSomeDays} className="mb-3">
        {pending ? 'Building your plan' : 'Build this plan'}
      </Button>

      <Card>
        <WeekView
          days={preview.days}
          trainingDays={trainingDays.length === daysPerWeek ? trainingDays : []}
          minutesPerDay={preview.estimatedMinutesPerDay}
        />
      </Card>

      <WhyThisPlan report={preview} />
    </form>
  )
}
