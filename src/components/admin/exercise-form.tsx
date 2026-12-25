'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ledger/button'
import { Card, CardLabel } from '@/components/ledger/card'
import { FieldLabel, TextInput } from '@/components/ledger/field'
import { saveExerciseAction, type AdminResult } from '@/lib/admin/actions'
import { humanise } from '@/lib/format'
import { slugIsEditable, type ExerciseFormInput } from '@/lib/validation/admin'
import {
  equipmentSchema,
  JOINT_LOAD_FIELDS,
  exerciseStatusSchema,
  movementPatternSchema,
  muscleSchema,
  type ExerciseSource,
  type JointLoadField,
} from '@/lib/validation/domain'

const INITIAL: AdminResult = { error: null }
const SELECT = 'bg-raise border-line text-bone w-full rounded-lg border px-3 py-2.5 text-sm'

const JOINT_LABELS: Record<JointLoadField, string> = {
  kneeLoad: 'Knee',
  hipLoad: 'Hip',
  lowerBackLoad: 'Lower back',
  shoulderLoad: 'Shoulder',
  elbowLoad: 'Elbow',
  wristLoad: 'Wrist',
}

/**
 * The exercise form, used unchanged for creating and editing.
 *
 * §8.4 asks for a hand-added exercise to be a first-class citizen, so this is the same form,
 * the same validation and the same fields as an imported one — the only difference is that
 * a new row is marked MANUAL and the seed will never touch it again.
 */
export function ExerciseForm({
  exercise,
  editedFields,
  source,
}: {
  exercise: (ExerciseFormInput & { id?: string }) | null
  editedFields?: readonly string[]
  source?: ExerciseSource
}) {
  const [state, formAction, pending] = useActionState(saveExerciseAction, INITIAL)

  return (
    <form action={formAction}>
      {exercise?.id && <input type="hidden" name="id" value={exercise.id} />}

      <Card>
        <CardLabel>Identity</CardLabel>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="name">Name</FieldLabel>
            <TextInput id="name" name="name" defaultValue={exercise?.name ?? ''} required />
          </div>
          <div>
            <FieldLabel htmlFor="slug">Slug</FieldLabel>
            <TextInput
              id="slug"
              name="slug"
              defaultValue={exercise?.slug ?? ''}
              placeholder="dumbbell-something-press"
              readOnly={source !== undefined && !slugIsEditable(source)}
              required
            />
            {source !== undefined && !slugIsEditable(source) && (
              <p className="text-faint mt-1.5 text-[11px] leading-[1.5]">
                Fixed: the seed matches this row by its slug, so renaming it would create a second
                copy on the next run.
              </p>
            )}
          </div>
        </div>
      </Card>

      <Card>
        <CardLabel>What it trains</CardLabel>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="movementPattern">Movement pattern</FieldLabel>
            <select
              id="movementPattern"
              name="movementPattern"
              defaultValue={exercise?.movementPattern ?? ''}
              className={SELECT}
            >
              <option value="">None — browsable only</option>
              {movementPatternSchema.options.map((pattern) => (
                <option key={pattern} value={pattern}>
                  {humanise(pattern)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <FieldLabel htmlFor="primaryMuscle">Primary muscle</FieldLabel>
            <select
              id="primaryMuscle"
              name="primaryMuscle"
              defaultValue={exercise?.primaryMuscle ?? 'CHEST'}
              className={SELECT}
            >
              {muscleSchema.options.map((muscle) => (
                <option key={muscle} value={muscle}>
                  {humanise(muscle)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="mt-3">
          <legend className="text-dim mb-1.5 text-[9.5px] font-semibold tracking-[0.14em] uppercase">
            Secondary muscles
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {muscleSchema.options.map((muscle) => (
              <label key={muscle}>
                <input
                  type="checkbox"
                  name="secondaryMuscles"
                  value={muscle}
                  defaultChecked={exercise?.secondaryMuscles.includes(muscle) ?? false}
                  className="peer sr-only"
                />
                <span className="bg-raise border-line text-dim peer-checked:border-signal peer-checked:text-signal peer-focus-visible:outline-signal block cursor-pointer rounded-full border px-2.5 py-1.5 text-[11px] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
                  {humanise(muscle)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </Card>

      <Card>
        <CardLabel>How the engine treats it</CardLabel>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="equipment">Equipment</FieldLabel>
            <select
              id="equipment"
              name="equipment"
              defaultValue={exercise?.equipment ?? 'BARBELL'}
              className={SELECT}
            >
              {equipmentSchema.options.map((item) => (
                <option key={item} value={item}>
                  {humanise(item)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <FieldLabel htmlFor="fatigueCost">Fatigue cost (1 cheap, 3 expensive)</FieldLabel>
            <TextInput
              id="fatigueCost"
              name="fatigueCost"
              type="number"
              min={1}
              max={3}
              defaultValue={exercise?.fatigueCost ?? 2}
            />
          </div>

          <div>
            <FieldLabel htmlFor="defaultRepLow">Default reps, bottom</FieldLabel>
            <TextInput
              id="defaultRepLow"
              name="defaultRepLow"
              type="number"
              min={1}
              defaultValue={exercise?.defaultRepLow ?? 8}
            />
          </div>

          <div>
            <FieldLabel htmlFor="defaultRepHigh">Default reps, top</FieldLabel>
            <TextInput
              id="defaultRepHigh"
              name="defaultRepHigh"
              type="number"
              min={1}
              defaultValue={exercise?.defaultRepHigh ?? 12}
            />
          </div>
        </div>

        <fieldset className="mt-3">
          <legend className="text-dim mb-1.5 text-[9.5px] font-semibold tracking-[0.14em] uppercase">
            Joint load (1 little, 3 a lot)
          </legend>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {JOINT_LOAD_FIELDS.map((field) => (
              <div key={field}>
                <FieldLabel htmlFor={field}>{JOINT_LABELS[field]}</FieldLabel>
                <TextInput
                  id={field}
                  name={field}
                  type="number"
                  min={1}
                  max={3}
                  defaultValue={exercise?.[field] ?? ''}
                />
              </div>
            ))}
          </div>
          <p className="text-faint mt-1.5 text-[11px] leading-[1.5]">
            Leave a joint blank if you have not judged it. Blank is not the same as gentle.
          </p>
        </fieldset>

        <div className="mt-3 space-y-2">
          <Checkbox
            name="isUnilateral"
            label="One side at a time"
            hint="Doubles the time the engine budgets for the slot."
            defaultChecked={exercise?.isUnilateral ?? false}
          />
          <Checkbox
            name="isStretchBiased"
            label="Loads the muscle at long length"
            hint="A seated leg curl rather than a lying one. The engine guarantees one of these per muscle each week."
            defaultChecked={exercise?.isStretchBiased ?? false}
          />
          <Checkbox
            name="isProgrammable"
            label="The engine may select it"
            hint="Everything is browsable. This decides whether automatic generation can pick it."
            defaultChecked={exercise?.isProgrammable ?? false}
          />
        </div>

        <div className="mt-3">
          <FieldLabel htmlFor="status">Status</FieldLabel>
          <select
            id="status"
            name="status"
            defaultValue={exercise?.status ?? 'DRAFT'}
            className={SELECT}
          >
            {exerciseStatusSchema.options.map((status) => (
              <option key={status} value={status}>
                {humanise(status)}
              </option>
            ))}
          </select>
          <p className="text-faint mt-1.5 text-[11px]">Drafts never reach generation.</p>
        </div>
      </Card>

      {editedFields && editedFields.length > 0 && (
        <p className="text-faint mb-2 text-[11px] leading-[1.5]">
          Edited here and protected from the seed: {editedFields.map(humanise).join(', ')}.
        </p>
      )}

      <p className="text-warn mb-2 min-h-[16px] text-[11.5px]" role="status" aria-live="polite">
        {state.error}
      </p>

      <Button type="submit" disabled={pending}>
        {pending ? 'Saving' : exercise?.id ? 'Save changes' : 'Create exercise'}
      </Button>
    </form>
  )
}

function Checkbox({
  name,
  label,
  hint,
  defaultChecked,
}: {
  name: string
  label: string
  hint: string
  defaultChecked: boolean
}) {
  return (
    <label className="flex items-start gap-2.5">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="accent-signal mt-0.5 size-4 flex-none"
      />
      <span>
        <span className="block text-[12.5px]">{label}</span>
        <span className="text-faint block text-[11px] leading-[1.5]">{hint}</span>
      </span>
    </label>
  )
}
