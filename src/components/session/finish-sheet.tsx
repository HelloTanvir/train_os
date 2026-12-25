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
  type NamedAnchorSwap,
  type SessionFeedbackScores,
} from '@/lib/program/autoregulation'
import { weekPrescription } from '@/lib/program/progression'
import { finishSessionAction } from '@/lib/session/actions'
import { clearSession } from '@/lib/session/queue'
import { cn } from '@/lib/utils'
import { JOINT_ANSWERS, type BudgetedMuscle, type JointAnswer } from '@/lib/validation/domain'

type Answers = Partial<SessionFeedbackScores>

const QUESTIONS = [
  { key: 'pump', prompt: 'Pump in the worked muscles', options: ['Low', 'Moderate', 'Insane'] },
  {
    key: 'soreness',
    prompt: 'Soreness coming in',
    options: ['Never got sore', 'Healed a while back', 'Still sore today'],
  },
  { key: 'jointPain', prompt: 'Joint pain', options: ['None', 'A little', 'Real pain'] },
  { key: 'workload', prompt: 'Effort', options: ['Easy', 'Pretty good', 'Too much'] },
] as const satisfies readonly {
  key: keyof SessionFeedbackScores
  prompt: string
  options: readonly string[]
}[]

/**
 * Four taps, then the consequence, then the commit. Real joint pain asks one more: where.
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
  dayName,
  muscles,
  anchorSwaps,
  weekIndex,
  totalWeeks,
  flushQueue,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  sessionId: string
  dayName: string
  muscles: BudgetedMuscle[]
  /** What pain in each joint would do to the anchors. Null when the block has no later session. */
  anchorSwaps: Record<JointAnswer, NamedAnchorSwap[]> | null
  weekIndex: number
  totalWeeks: number
  /** Sends anything still queued. Resolves false if it could not. */
  flushQueue: () => Promise<boolean>
}) {
  const router = useRouter()
  const [answers, setAnswers] = useState<Answers>({})
  const [where, setWhere] = useState<JointAnswer>()
  const [showVerdict, setShowVerdict] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const hurts = answers.jointPain === 2
  const complete =
    QUESTIONS.every((question) => answers[question.key] !== undefined) &&
    (!hurts || where !== undefined)
  // Left out unless there is real pain, so an answer given before a change of mind is not sent.
  const painfulJoint = hurts && where && where !== 'UNSURE' ? where : null
  const feedback = { ...(answers as SessionFeedbackScores), painfulJoint }
  const verdict = complete ? autoregulate(feedback) : null
  // Null in the final week: there is no week after the deload, and promising one was a lie
  // the sheet told every user who finished a block.
  const nextWeek = weekIndex < totalWeeks ? weekPrescription(weekIndex + 1) : null

  const answer = (key: keyof SessionFeedbackScores, value: number) => {
    setAnswers((current) => ({ ...current, [key]: value }))
    setShowVerdict(false)
  }

  const submit = () => {
    if (!complete) return
    if (!showVerdict) {
      setShowVerdict(true)
      return
    }

    startTransition(async () => {
      // Anything still queued goes first. Finishing with sets unsent leaves a COMPLETED
      // session whose work is stranded in IndexedDB — invisible to insights, to personal
      // bests and to the next session's ghost values, and unrecoverable once the draft is
      // cleared.
      if (!(await flushQueue())) {
        setError('Some sets have not saved yet. Stay on this screen until they do.')
        return
      }

      const result = await finishSessionAction(sessionId, feedback)
      if (result.error) {
        setError(result.error)
        return
      }

      await clearSession(sessionId)
      onOpenChange(false)
      router.push('/today')
      router.refresh()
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
            Four taps. This decides next week&rsquo;s set count for the muscles you just trained.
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
                    setShowVerdict(false)
                  }}
                  className="grid-cols-4"
                />
              )}
            </Fragment>
          ))}

          {/* Announced, and focused, because it is the app telling the user what it is about
              to do to next week on their behalf. */}
          {showVerdict && verdict && (
            <div
              role="status"
              aria-live="polite"
              tabIndex={-1}
              ref={(node) => node?.focus()}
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
                  anchorSwaps?.[painfulJoint ?? 'UNSURE'] ?? [],
                  painfulJoint,
                )}
              </p>
              <p className="text-dim mt-1.5 text-[11px] leading-[1.5]">
                Based on: {verdict.reasons.join(', ') || 'a clean session'}.
                {nextWeek
                  ? ` Week ${weekIndex + 1} also moves you to ${nextWeek.label}.`
                  : ' That is the last session of the block — the next one rebuilds around fresh accessories.'}
              </p>
            </div>
          )}

          <p className="text-warn mb-2 min-h-[16px] text-[11.5px]" role="status" aria-live="polite">
            {error}
          </p>

          <Button onClick={submit} disabled={!complete || pending}>
            {pending ? 'Saving' : showVerdict ? 'Apply to next week' : 'See the adjustment'}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

/** One question's row of taps. */
function Choices<Value extends string | number>({
  name,
  prompt,
  options,
  selected,
  onSelect,
  className = 'grid-cols-3',
}: {
  name: string
  prompt: string
  options: readonly { label: string; value: Value }[]
  selected: Value | undefined
  onSelect: (value: Value) => void
  className?: string
}) {
  return (
    <fieldset className="mb-3.5">
      <legend className="mb-1.5 text-[12.5px] font-semibold">{prompt}</legend>
      <div className={cn('grid gap-1.5', className)}>
        {options.map(({ label, value }) => (
          <label key={label}>
            <input
              type="radio"
              name={name}
              value={value}
              checked={selected === value}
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
