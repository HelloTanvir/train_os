'use client'

import { Fragment, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ledger/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { humanise } from '@/lib/format'
import {
  autoregulate,
  describeVerdict,
  workDone,
  type LiftSwapSummary,
  type SessionFeedbackScores,
} from '@/lib/program/autoregulation'
import { replacedLifts, swapsFor, type JointPainPlan } from '@/lib/program/adjust'
import { effortText, weekPrescription } from '@/lib/program/progression'
import { forgetPage, isKept } from '@/lib/offline/copies'
import { hasUnstoredEntries } from '@/lib/session/queue'
import { sendFinish, type FinishOutcome } from '@/lib/session/send'
import { keepWaiting } from '@/lib/session/waiting'
import type { LiftView, SessionSlotView } from '@/lib/session/session-slots'
import { cn } from '@/lib/utils'
import {
  JOINT_ANSWERS,
  JOINT_LOAD_FIELD,
  type Experience,
  type JointAnswer,
} from '@/lib/validation/domain'

type SessionLift = Pick<LiftView, 'exerciseId' | 'name' | 'joints'>

/** One slot as the session left it. */
interface FinishedSlot {
  planned: SessionLift & Pick<SessionSlotView, 'muscle' | 'targetSets'>
  alternatives: readonly SessionLift[]
  /** The lift each ticked set was done as. */
  performedIds: readonly string[]
}

type Answers = Partial<SessionFeedbackScores>

const QUESTIONS = [
  {
    key: 'pump',
    prompt: 'How pumped did the muscles feel?',
    options: ['Not much', 'Good', 'Very'],
  },
  {
    key: 'soreness',
    prompt: 'Were they still sore from last time?',
    options: ['Never got sore', 'Healed in time', 'Still sore'],
  },
  { key: 'jointPain', prompt: 'Any joint pain?', options: ['None', 'A little', 'Real pain'] },
  {
    key: 'workload',
    prompt: 'How hard was it overall?',
    options: ['Easy', 'About right', 'Too much'],
  },
] as const satisfies readonly {
  key: keyof SessionFeedbackScores
  prompt: string
  options: readonly string[]
}[]

/**
 * Four taps and the consequence, then the commit. Real joint pain asks two more: where, and which lift.
 *
 * The verdict is shown before it is applied because the adjustment is the app doing
 * something to next week on the user's behalf — and the same pure function computes what is
 * shown here and what the server writes, so the sentence is not a summary of the change, it
 * is the change.
 */
export function FinishSheet({
  open,
  onOpenChange,
  sessionId,
  userId,
  dayName,
  summary,
  slots,
  extraLifts,
  missedLifts,
  jointPainPlans,
  weekIndex,
  totalWeeks,
  experience,
  isLate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  sessionId: string
  userId: string
  dayName: string
  /** How much was done, so leaving sets out is a choice and not a surprise. */
  summary: string
  slots: readonly FinishedSlot[]
  /** Lifts done on top of the plan. */
  extraLifts: readonly SessionLift[]
  /** Names of the lifts with a set under the rep range. */
  missedLifts: readonly string[]
  /** What pain in each joint would do to them. Null when the block has no later session. */
  jointPainPlans: Record<JointAnswer, JointPainPlan<LiftSwapSummary>> | null
  weekIndex: number
  totalWeeks: number
  experience: Experience
  /** Written down long after it was done, so now is not when it ended. */
  isLate: boolean
}) {
  const router = useRouter()
  const [answers, setAnswers] = useState<Answers>({})
  const [where, setWhere] = useState<JointAnswer>()
  /** Empty when the user is not sure which lift it was. */
  const [hurtIds, setHurtIds] = useState<string[]>()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  // The planned lifts, because one may be the reason for a swap, and whatever was done instead
  // or on top.
  const standIns = [
    ...slots.flatMap(({ alternatives, performedIds }) =>
      alternatives.filter((lift) => performedIds.includes(lift.exerciseId)),
    ),
    ...extraLifts,
  ]
  const lifts = [...slots.map((slot) => slot.planned), ...standIns]

  const hurts = answers.jointPain === 2
  const complete =
    QUESTIONS.every((question) => answers[question.key] !== undefined) &&
    (!hurts || (where !== undefined && hurtIds !== undefined))
  // Left out unless there is real pain, so an answer given before a change of mind is not sent.
  const painfulJoint = hurts && where && where !== 'UNSURE' ? where : null
  const painfulExerciseIds = hurts ? (hurtIds ?? []) : []
  const feedback = { ...(answers as SessionFeedbackScores), painfulJoint, painfulExerciseIds }
  const { isComplete, muscles } = workDone(
    slots.map(({ planned, performedIds }) => ({
      muscle: planned.muscle,
      askedSets: planned.targetSets,
      doneSets: performedIds.length,
    })),
  )
  const verdict = complete ? autoregulate(feedback, isComplete) : null
  const plan = jointPainPlans?.[painfulJoint ?? 'UNSURE']
  const inPlan = new Set(plan?.named.map((swap) => swap.exerciseId))
  const done = new Set(lifts.map((lift) => lift.exerciseId))
  const swaps = plan
    ? swapsFor(
        {
          // One kept for the rest of the plan has a plan of its own.
          named: [
            ...plan.named,
            ...standIns.filter((lift) => !inPlan.has(lift.exerciseId)).map(todayOnly),
          ],
          guessed: plan.guessed.filter((swap) => done.has(swap.exerciseId)),
        },
        painfulExerciseIds,
        replacedLifts(
          slots.map(({ planned, performedIds }) => ({
            plannedId: planned.exerciseId,
            performedIds,
          })),
        ),
        (swap) => swap.exerciseId,
      )
    : null
  // Null in the final week: there is no week after the deload, and promising one was a lie
  // the sheet told every user who finished a block.
  const nextWeek = weekIndex < totalWeeks ? weekPrescription(weekIndex + 1, experience) : null

  const answer = (key: keyof SessionFeedbackScores, value: number) => {
    setAnswers((current) => ({ ...current, [key]: value }))
  }

  const toggleLift = (id: string) => {
    setHurtIds((current = []) => {
      if (!current.includes(id)) return [...current, id]
      const rest = current.filter((entry) => entry !== id)
      return rest.length > 0 ? rest : undefined
    })
  }

  const submit = () => {
    if (!complete) return

    startTransition(async () => {
      setError(null)
      // An end before the start is saved as the start, which says the length is not known.
      const endedAt = isLate ? new Date(0) : new Date()
      // Kept first, so a phone that dies while sending still has it.
      const finish = { feedback, endedAt }
      const kept =
        (await keepWaiting({ sessionId, userId, finish })) && !hasUnstoredEntries(sessionId)
      const outcome = await Promise.race([sendFinish(sessionId, finish), outOfPatience()])

      if (outcome.status === 'refused') {
        setError(outcome.reason)
        return
      }
      if (outcome.status === 'sent') {
        onOpenChange(false)
        // Today says nothing about a workout from another day, so that one opens itself.
        router.push(isLate ? `/insights/workouts/${sessionId}` : '/today')
        router.refresh()
        return
      }

      if (!kept) {
        setError('No signal, and this phone will not store the workout. Stay here and try again.')
        return
      }
      if (!(await isKept('/today'))) {
        setError('Saved on this phone. Ledger sends it when there is signal.')
        return
      }
      await forgetPage(`/session/${sessionId}`)
      // A full load, because the router would wait behind a request that is still hanging.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = '/today'
    })
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="bg-ink border-line max-h-[88%] overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="text-lg font-extrabold">How did that go?</SheetTitle>
          <SheetDescription className="text-dim text-xs leading-[1.55]">
            {summary}. Four taps, and Ledger sets up your next {dayName}.
          </SheetDescription>
        </SheetHeader>

        <div className="px-4 pb-8">
          {QUESTIONS.map((question) => (
            <Fragment key={question.key}>
              <Choices
                name={question.key}
                prompt={question.prompt}
                options={question.options.map((label, value) => ({ label, value }))}
                selected={answers[question.key]}
                onSelect={(value) => answer(question.key, value)}
              />
              {question.key === 'jointPain' && hurts && (
                <Choices
                  name="painfulJoint"
                  prompt="Where?"
                  options={JOINT_ANSWERS.map((value) => ({
                    label: value === 'UNSURE' ? 'Not sure' : humanise(value),
                    value,
                  }))}
                  selected={where}
                  onSelect={(value) => {
                    setWhere(value)
                  }}
                  className="grid-cols-4"
                />
              )}
              {question.key === 'jointPain' && hurts && where && (
                <Choices
                  name="painfulLifts"
                  prompt="Which lift? Pick any that hurt."
                  multiple
                  options={[
                    ...byLoadOn(where, lifts).map(({ exerciseId, name }) => ({
                      label: name,
                      value: exerciseId,
                    })),
                    { label: 'Not sure', value: NOT_SURE },
                  ]}
                  selected={hurtIds?.length === 0 ? NOT_SURE : hurtIds}
                  onSelect={(value) => {
                    if (value !== NOT_SURE) return toggleLift(value)
                    setHurtIds([])
                  }}
                  className="grid-cols-2"
                />
              )}
            </Fragment>
          ))}

          {/* Announced, because it is the app telling the user what it is about to do to next week
              on their behalf. */}
          {verdict && (
            <div
              role="status"
              aria-live="polite"
              className="border-signal mb-3 rounded-[9px] border bg-[color-mix(in_srgb,var(--signal)_6%,transparent)] p-3.5"
            >
              <h3 className="text-signal mb-1.5 text-[11.5px] font-extrabold tracking-[0.08em] uppercase">
                {nextWeek ? `Next ${dayName}` : dayName}
              </h3>
              <p className="text-[12.5px] leading-[1.55]">
                {describeVerdict(
                  verdict,
                  muscles,
                  dayName,
                  swaps,
                  painfulJoint,
                  painfulExerciseIds.length > 0,
                  missedLifts,
                )}
              </p>
              {missedLifts.length > 0 && (
                <p className="mt-1.5 text-[12.5px] leading-[1.55]">
                  Reps came in under the range on {missedLifts.join(', ')}.
                  {nextWeek && !nextWeek.isDeload && ' The next weight takes that into account.'}
                </p>
              )}
              <p className="text-dim mt-1.5 text-[11px] leading-[1.5]">
                Based on: {verdict.reasons.join(', ') || 'your answers, which ask for no change'}.
                {nextWeek
                  ? ` In week ${weekIndex + 1}, ${effortText(nextWeek).toLowerCase()}.`
                  : ' That is the last session of the block — the next one brings in some new lifts.'}
              </p>
            </div>
          )}

          <p className="text-warn mb-2 min-h-[16px] text-[11.5px]" role="status" aria-live="polite">
            {error}
          </p>

          <Button onClick={submit} disabled={!complete || pending}>
            {pending ? 'Saving' : 'Save workout'}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

const NOT_SURE = 'NOT_SURE'

/** Longer than a page gets, because swapping painful lifts rebuilds the block. */
const PATIENCE_MS = 8000

/** A gym's signal often hangs rather than failing. */
const outOfPatience = () =>
  new Promise<FinishOutcome>((resolve) =>
    setTimeout(() => resolve({ status: 'failed' }), PATIENCE_MS),
  )

function todayOnly({ exerciseId, name }: SessionLift): LiftSwapSummary {
  return { exerciseId, from: name, to: null, outcome: 'TODAY_ONLY' }
}

/** The likeliest culprits first. A lift nobody has scored goes last, in plan order. */
function byLoadOn(where: JointAnswer, lifts: readonly SessionLift[]): readonly SessionLift[] {
  if (where === 'UNSURE') return lifts
  const field = JOINT_LOAD_FIELD[where]
  return [...lifts].sort((a, b) => (b.joints[field] ?? 0) - (a.joints[field] ?? 0))
}

/** One question's taps. */
function Choices<Value extends string | number>({
  name,
  prompt,
  options,
  selected,
  onSelect,
  multiple = false,
  className = 'grid-cols-3',
}: {
  name: string
  prompt: string
  options: readonly { label: string; value: Value }[]
  selected: Value | readonly Value[] | undefined
  onSelect: (value: Value) => void
  multiple?: boolean
  className?: string
}) {
  return (
    <fieldset className="mb-3.5">
      <legend className="mb-1.5 text-[12.5px] font-semibold">{prompt}</legend>
      <div className={cn('grid gap-1.5', className)}>
        {options.map(({ label, value }) => (
          <label key={value}>
            <input
              type={multiple ? 'checkbox' : 'radio'}
              name={name}
              value={value}
              checked={Array.isArray(selected) ? selected.includes(value) : selected === value}
              onChange={() => onSelect(value)}
              className="peer sr-only"
            />
            <span className="bg-raise border-line text-dim peer-checked:border-signal peer-checked:text-signal peer-focus-visible:outline-signal block cursor-pointer rounded-lg border px-1 py-2.5 text-center text-[10.5px] leading-[1.3] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
