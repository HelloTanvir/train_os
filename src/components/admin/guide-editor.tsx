'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ledger/button'
import { Card, CardLabel } from '@/components/ledger/card'
import { FieldLabel } from '@/components/ledger/field'
import { Textarea } from '@/components/ui/textarea'
import { saveGuideAction } from '@/lib/admin/actions'
import { humanise } from '@/lib/format'
import type { ExerciseGuideContent } from '@/lib/validation/guide'
import { guideDepthSchema, type GuideDepth } from '@/lib/validation/domain'

const DEPTH_HINT: Record<GuideDepth, string> = {
  FULL: 'Step-by-step, the cues that change the lift, and the mistakes worth catching.',
  CUES_ONLY: 'A handful of cues specific to this variation. No steps, no mistake list.',
  IMPORTED: 'Source instructions, cleaned up. Nothing here was written for this exercise.',
}

/**
 * The guide editor.
 *
 * The depth tier is a field rather than something inferred from what happens to be filled
 * in, so an unfinished guide is visibly unfinished instead of silently passing as a
 * shallower tier. The detail sheet renders only the sections that have content, which is why
 * leaving one empty is safe.
 */
export function GuideEditor({
  exerciseId,
  depth,
  content,
}: {
  exerciseId: string
  depth: GuideDepth
  content: ExerciseGuideContent
}) {
  const router = useRouter()
  const [tier, setTier] = useState<GuideDepth>(depth)
  const [steps, setSteps] = useState(content.steps.join('\n'))
  const [cues, setCues] = useState(
    content.cues.map((cue) => `${cue.label} | ${cue.text}`).join('\n'),
  )
  const [mistakes, setMistakes] = useState(
    content.commonMistakes.map((item) => `${item.label} | ${item.why} | ${item.fix}`).join('\n'),
  )
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const save = () =>
    startTransition(async () => {
      const result = await saveGuideAction(exerciseId, {
        depth: tier,
        steps: splitLines(steps),
        cues: splitLines(cues)
          .map(toCue)
          .filter((cue) => cue !== null),
        commonMistakes: splitLines(mistakes)
          .map(toMistake)
          .filter((item) => item !== null),
      })

      setError(result.error)
      if (!result.error) router.refresh()
    })

  return (
    <Card>
      <CardLabel>Guide</CardLabel>

      <div className="mt-3">
        <FieldLabel htmlFor="depth">Depth tier</FieldLabel>
        <div className="flex gap-1.5">
          {guideDepthSchema.options.map((option) => (
            <label key={option} className="flex-1">
              <input
                type="radio"
                name="depth"
                value={option}
                checked={tier === option}
                onChange={() => setTier(option)}
                className="peer sr-only"
              />
              <span className="bg-raise border-line text-dim peer-checked:border-signal peer-checked:text-signal block cursor-pointer rounded-lg border px-2 py-2.5 text-center text-[11px]">
                {humanise(option)}
              </span>
            </label>
          ))}
        </div>
        <p className="text-faint mt-1.5 text-[11px] leading-[1.5]">{DEPTH_HINT[tier]}</p>
      </div>

      <div className="mt-4">
        <FieldLabel htmlFor="steps">Steps — one per line</FieldLabel>
        <Textarea
          id="steps"
          rows={6}
          value={steps}
          onChange={(event) => setSteps(event.target.value)}
          className="bg-raise border-line text-bone text-[12.5px]"
        />
      </div>

      <div className="mt-3">
        <FieldLabel htmlFor="cues">Cues — one per line, as `Label | text`</FieldLabel>
        <Textarea
          id="cues"
          rows={6}
          value={cues}
          onChange={(event) => setCues(event.target.value)}
          className="bg-raise border-line text-bone text-[12.5px]"
        />
      </div>

      <div className="mt-3">
        <FieldLabel htmlFor="mistakes">
          Mistakes — one per line, as `Error | why it matters | the fix`
        </FieldLabel>
        <Textarea
          id="mistakes"
          rows={6}
          value={mistakes}
          onChange={(event) => setMistakes(event.target.value)}
          className="bg-raise border-line text-bone text-[12.5px]"
        />
        <p className="text-faint mt-1.5 text-[11px] leading-[1.5]">
          The middle part is what the mistake costs. Without it a lifter fixes it once and
          reintroduces it next week.
        </p>
      </div>

      <p className="text-warn my-2 min-h-[16px] text-[11.5px]" role="status" aria-live="polite">
        {error}
      </p>

      <Button onClick={save} disabled={pending}>
        {pending ? 'Saving' : 'Save guide'}
      </Button>

      <p className="text-faint mt-2 text-[11px] leading-[1.5]">
        Saving marks this guide as hand-edited, so re-running the seed will leave it alone.
      </p>
    </Card>
  )
}

const splitLines = (value: string) =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

function toCue(line: string) {
  const [label, ...rest] = line.split('|')
  const text = rest.join('|').trim()
  return label?.trim() && text ? { label: label.trim(), text } : null
}

function toMistake(line: string) {
  const [label, why, ...rest] = line.split('|')
  const fix = rest.join('|').trim()
  return label?.trim() && why?.trim() && fix ? { label: label.trim(), why: why.trim(), fix } : null
}
