'use client'

import { useId, useState } from 'react'
import { Button } from '@/components/ledger/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import type { ImportSummary, LiftChoices } from '@/lib/db/history'
import {
  deleteImportedHistoryAction,
  findLiftChoicesAction,
  importHistoryAction,
} from '@/lib/history/actions'
import { parseHevy, type HevyHistory } from '@/lib/history/hevy'
import { IMPORT_BATCH_SIZE } from '@/lib/validation/history'

const FAILED = 'That did not work. Check your signal and try again.'

interface Preview {
  history: HevyHistory
  lifts: { name: string; sets: number }[]
  choices: LiftChoices
}

/** Reading workouts in from Hevy, and taking everything out again. */
export function TrainingHistory({ imported }: { imported: ImportSummary | null }) {
  const [preview, setPreview] = useState<Preview | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState(false)
  const fileId = useId()

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setMessage(null)
    try {
      await work()
    } catch {
      setMessage(FAILED)
    } finally {
      setBusy(false)
    }
  }

  const open = async (file: File) => {
    const result = parseHevy(await file.text())
    if (!result.ok) {
      setMessage(result.reason)
      return
    }

    const counts = new Map<string, number>()
    for (const { liftName } of result.history.workouts.flatMap((workout) => workout.sets)) {
      counts.set(liftName, (counts.get(liftName) ?? 0) + 1)
    }
    const choices = await findLiftChoicesAction([...counts.keys()])
    if (!choices) {
      setMessage('There are more lifts in that file than Ledger can take.')
      return
    }

    // The ones with no match come first, because they are the ones to look at.
    const lifts = [...counts]
      .map(([name, sets]) => ({ name, sets }))
      .sort(
        (a, b) =>
          Number(Object.hasOwn(choices.matches, a.name)) -
            Number(Object.hasOwn(choices.matches, b.name)) || b.sets - a.sets,
      )
    setPreview({ history: result.history, lifts, choices })
  }

  const remove = async () => {
    await deleteImportedHistoryAction()
    setRemoving(false)
    setMessage('Imported history removed.')
  }

  const download = () => {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    const link = document.createElement('a')
    link.href = `/settings/export?${new URLSearchParams({ timeZone })}`
    link.click()
  }

  return (
    <>
      {/* The server's clock can put a late workout on another day than the phone's. */}
      <p className="text-dim mt-2 text-[12px] leading-[1.5]" suppressHydrationWarning>
        {imported
          ? `Imported: ${count(imported.workouts, 'workout')} and ${count(imported.sets, 'set')}, ${span(imported.from, imported.to)}.`
          : 'Bring your workouts from Hevy, and Ledger can suggest starting weights and knows your records. In Hevy, export your workouts from Settings, then choose the file here.'}
      </p>
      <p className="text-signal my-2 min-h-[16px] text-[11.5px]" role="status">
        {message}
      </p>

      <input
        id={fileId}
        type="file"
        accept=".csv,text/csv"
        aria-label="Hevy export file"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Cleared so that choosing the same file again is still a change.
          event.target.value = ''
          if (file) void run(() => open(file))
        }}
      />
      <div className="grid gap-2">
        <Button onClick={() => document.getElementById(fileId)?.click()} disabled={busy}>
          Import from Hevy
        </Button>
        <Button variant="ghost" onClick={download}>
          Export everything
        </Button>
        {imported && !removing && (
          <Button variant="ghost" onClick={() => setRemoving(true)} disabled={busy}>
            Remove imported history
          </Button>
        )}
        {imported && removing && (
          <>
            <p className="text-dim text-[12px] leading-[1.5]">
              This removes all {count(imported.workouts, 'imported workout')}. What you logged in
              Ledger stays.
            </p>
            <Button variant="danger" onClick={() => void run(remove)} disabled={busy}>
              Remove it
            </Button>
            <Button variant="ghost" onClick={() => setRemoving(false)} disabled={busy}>
              Keep it
            </Button>
          </>
        )}
      </div>

      {preview && (
        <ImportSheet
          {...preview}
          onClose={() => setPreview(null)}
          onImported={(saved) => {
            setPreview(null)
            setMessage(
              saved > 0
                ? `Imported ${count(saved, 'workout')}.`
                : 'Nothing to import: Ledger already has these workouts.',
            )
          }}
        />
      )}
    </>
  )
}

function ImportSheet({
  history,
  lifts,
  choices,
  onClose,
  onImported,
}: Preview & { onClose: () => void; onImported: (saved: number) => void }) {
  const [names, setNames] = useState<Record<string, string>>(() => {
    const byId = new Map(choices.exercises.map(({ id, name }) => [id, name]))
    return Object.fromEntries(
      lifts.map(({ name }) => [name, byId.get(choices.matches[name] ?? '') ?? '']),
    )
  })
  const [sent, setSent] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const listId = useId()

  const { workouts, skippedSets, unit } = history
  const byName = new Map(choices.exercises.map(({ id, name }) => [name.toLowerCase(), id]))
  const idFor = (lift: string) => byName.get(names[lift]?.trim().toLowerCase() ?? '')

  const starts = workouts.map((workout) => workout.startedAt.getTime())
  const sets = lifts.reduce((total, lift) => total + lift.sets, 0)
  const unmatched = lifts.filter((lift) => !idFor(lift.name)).length

  const save = async () => {
    setError(null)
    setSent(0)
    let saved = 0
    try {
      for (let start = 0; start < workouts.length; start += IMPORT_BATCH_SIZE) {
        const batch = workouts.slice(start, start + IMPORT_BATCH_SIZE)
        const inBatch = new Set(batch.flatMap((workout) => workout.sets.map((set) => set.liftName)))
        const matches = Object.fromEntries(
          [...inBatch].flatMap((lift) => {
            const id = idFor(lift)
            return id ? [[lift, id]] : []
          }),
        )

        const result = await importHistoryAction({ unit, workouts: batch, matches })
        if (result.error !== null) throw new Error(result.error)
        saved += result.saved
        setSent(start + batch.length)
      }
      onImported(saved)
    } catch {
      setError('Not everything was saved. Check your signal and import again: nothing is doubled.')
      setSent(null)
    }
  }

  return (
    <Sheet open onOpenChange={(open) => !open && sent === null && onClose()}>
      <SheetContent
        side="bottom"
        className="bg-ink border-line max-h-[88%] overflow-y-auto rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="text-lg font-extrabold">Import from Hevy</SheetTitle>
          <SheetDescription className="text-dim text-xs leading-[1.55]">
            {count(workouts.length, 'workout')} and {count(sets, 'set')},{' '}
            {span(new Date(Math.min(...starts)), new Date(Math.max(...starts)))}, in{' '}
            {unit.toLowerCase()}.
            {skippedSets > 0 &&
              ` ${count(skippedSets, 'set')} without reps, such as cardio, will be left out.`}
          </SheetDescription>
        </SheetHeader>

        <div className="px-4 pb-8">
          <p className="text-dim mb-3 text-[12px] leading-[1.5]">
            {unmatched > 0
              ? `${unmatched} of ${count(lifts.length, 'lift')} matched nothing in Ledger. Choose a lift for the ones you know, or leave them empty: they are kept, but suggest nothing.`
              : 'Every lift matched. Check them, because a wrong match suggests a wrong weight.'}
          </p>

          <datalist id={listId}>
            {choices.exercises.map(({ id, name }) => (
              <option key={id} value={name} />
            ))}
          </datalist>
          <ul className="mb-4">
            {lifts.map((lift) => {
              const typed = names[lift.name] ?? ''
              const isUnknown = typed.trim() !== '' && !idFor(lift.name)
              return (
                <li key={lift.name} className="border-line border-b py-2.5 last:border-b-0">
                  <label>
                    <span className="flex justify-between gap-3 text-[12.5px]">
                      {lift.name}
                      <span className="text-dim flex-none font-mono text-[10.5px]">
                        {count(lift.sets, 'set')}
                      </span>
                    </span>
                    <input
                      list={listId}
                      value={typed}
                      placeholder="No match"
                      disabled={sent !== null}
                      onChange={(event) =>
                        setNames((current) => ({ ...current, [lift.name]: event.target.value }))
                      }
                      className="bg-raise border-line text-bone placeholder:text-dim mt-1.5 w-full rounded-lg border px-3 py-2.5 text-base"
                    />
                  </label>
                  {isUnknown && (
                    <p className="text-warn mt-1 text-[11px]">Not a lift Ledger has.</p>
                  )}
                </li>
              )
            })}
          </ul>

          <p className="text-warn my-2 min-h-[16px] text-[11.5px]" role="status">
            {error}
          </p>
          <Button onClick={() => void save()} disabled={sent !== null}>
            {sent === null
              ? `Import ${count(workouts.length, 'workout')}`
              : `Importing ${sent} of ${workouts.length}`}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function count(total: number, noun: string): string {
  return `${total.toLocaleString('en-GB')} ${noun}${total === 1 ? '' : 's'}`
}

function span(from: Date, to: Date): string {
  const format = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' })
  return format.formatRange(from, to)
}
