'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ledger/button'
import { Card } from '@/components/ledger/card'
import { ExerciseSheet } from '@/components/session/exercise-sheet'
import { FinishSheet } from '@/components/session/finish-sheet'
import { LoadGuide } from '@/components/session/load-guide'
import { RestTimer, type RestState } from '@/components/session/rest-timer'
import { SetGrid } from '@/components/session/set-grid'
import { SwapSheet } from '@/components/session/swap-sheet'
import { useOfflineCopy } from '@/lib/offline/use-offline-copy'
import type { SessionSlotView } from '@/lib/session/session-slots'
import {
  isFindingLoad,
  isOtherLift,
  slotToday,
  suggestedSet,
  useSessionLog,
  type LoggedSet,
  type SlotInput,
} from '@/lib/session/use-session-log'
import { prepareRestSound } from '@/lib/session/rest-alert'
import type { SyncState } from '@/lib/session/use-set-sync'
import { useRealtimeRows } from '@/lib/session/use-realtime'
import { sessionPath } from '@/lib/session/waiting'
import { SUPERSET_TRANSITION_SECONDS } from '@/lib/program/supersets'
import type { JointPainPlan } from '@/lib/program/adjust'
import type { LiftSwapSummary } from '@/lib/program/autoregulation'
import type { BudgetedMuscle, Experience, JointAnswer, Unit } from '@/lib/validation/domain'

/**
 * The live session.
 *
 * A tick updates React state, writes to IndexedDB and starts the rest timer immediately; the
 * network happens afterwards and its failure is a small line of text, not a blocked
 * interface. That ordering is the point of the whole screen — this is the interaction the
 * app exists for, performed standing up, one-handed, often with no signal at all.
 */
export function SessionScreen({
  sessionId,
  userId,
  dayName,
  weekIndex,
  rirLabel,
  experience,
  slots,
  muscles,
  jointPainPlans,
  unit,
  totalWeeks,
}: {
  sessionId: string
  userId: string
  dayName: string
  weekIndex: number
  totalWeeks: number
  rirLabel: string
  experience: Experience
  slots: SessionSlotView[]
  muscles: BudgetedMuscle[]
  jointPainPlans: Record<JointAnswer, JointPainPlan<LiftSwapSummary>> | null
  unit: Unit
}) {
  const router = useRouter()
  const {
    log,
    knownClientIds,
    prepareRefresh,
    syncState,
    update,
    completeSet,
    undoSet,
    swapLift,
    drain,
    stats,
  } = useSessionLog(sessionId, slots)
  // Sent first: until the server has the session, it can only show the plan for it.
  const beforeCopyRefresh = useCallback(async () => {
    await drain()
    await prepareRefresh()
  }, [drain, prepareRefresh])
  useOfflineCopy(sessionPath(sessionId), beforeCopyRefresh)

  /**
   * A set logged on another device.
   *
   * Only an unfamiliar clientId triggers a refresh: Postgres reports this device's own
   * writes too, and reloading the page every time the queue drains would fight the person
   * using it.
   *
   * The known ids are read through a ref so this callback is stable. As a dependency they
   * change on every keystroke, which tore the realtime channel down and resubscribed it five
   * times while someone typed "102.5" — and an event arriving in one of those gaps was
   * simply lost, so the other device's set never appeared.
   */
  const known = useRef(knownClientIds)
  useEffect(() => {
    known.current = knownClientIds
  }, [knownClientIds])

  const refresh = useCallback(() => {
    void prepareRefresh().then(() => router.refresh())
  }, [prepareRefresh, router])

  const onRemoteSet = useCallback(
    (row: Record<string, unknown>) => {
      const clientId = typeof row['clientId'] === 'string' ? row['clientId'] : null
      if (clientId && !known.current.has(clientId)) refresh()
    },
    [refresh],
  )

  useRealtimeRows({ table: 'SetLog', filter: `sessionId=eq.${sessionId}`, onChange: onRemoteSet })

  // An undo arrives as a change to the session: see deleteSet for why. A session finished on the
  // other device is left alone, since refreshing would navigate away from anything unsent here.
  const onSessionChange = useCallback(
    (row: Record<string, unknown>) => {
      if (row['status'] === 'IN_PROGRESS') refresh()
    },
    [refresh],
  )
  useRealtimeRows({ table: 'Session', filter: `id=eq.${sessionId}`, onChange: onSessionChange })

  const [rest, setRest] = useState<RestState | null>(null)
  const [refusals, setRefusals] = useState<Record<string, string>>({})
  // Bumped on every rest so the timer remounts and starts again from full, even when the
  // rest that follows is identical to the one before it.
  const [restId, setRestId] = useState(0)
  const [finishing, setFinishing] = useState(false)

  const startRest = (slot: SessionSlotView) => {
    const paired = slot.supersetGroup !== null
    prepareRestSound()
    setRestId((current) => current + 1)
    setRest({
      seconds: paired ? SUPERSET_TRANSITION_SECONDS : slot.restSeconds,
      label: paired ? 'Short rest — switch to the paired lift' : `Rest — ${slot.name}`,
    })
  }

  const today = slots.map((planned) => {
    const slotLog = log.find((entry) => entry.slotId === planned.slotId)
    return { planned, slot: slotToday(planned, slotLog), sets: slotLog?.sets ?? [] }
  })
  const inUse = new Set(today.map(({ slot }) => slot.exerciseId))

  const swap = (slotId: string, exerciseId: string) => {
    swapLift(slotId, exerciseId)
    setRefusals((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith(`${slotId}:`))),
    )
  }

  return (
    <>
      <div className="border-line bg-ink sticky top-0 z-10 -mx-5 flex items-start justify-between gap-2.5 border-b px-5 pt-4 pb-2.5">
        <div>
          <p className="text-dim text-[10px] font-semibold tracking-[0.16em] uppercase">
            In session · target {rirLabel}
          </p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-[-0.02em]">{dayName}</h1>
        </div>
        <SyncBadge state={syncState} />
      </div>

      <div className="mt-4 pb-24">
        {syncState === 'blocked' && (
          <p className="text-warn mb-3 text-[11.5px] leading-[1.5]" role="status">
            Another workout is open on a different device. This one stays on this phone until you
            finish it. Both are kept.
          </p>
        )}
        {today.map(({ planned, slot, sets }) => {
          const swapped = slot.exerciseId !== planned.exerciseId

          return (
            <Card key={slot.slotId} className={slot.supersetGroup ? 'border-l-ok border-l-2' : ''}>
              <div className="mb-1 flex items-baseline justify-between gap-2.5">
                <ExerciseSheet guide={slot.guide} />
                <SwapSheet
                  current={slot}
                  options={[planned, ...planned.alternatives].filter(
                    (lift) =>
                      lift.exerciseId === slot.exerciseId ||
                      lift.exerciseId === planned.exerciseId ||
                      !inUse.has(lift.exerciseId),
                  )}
                  plannedId={planned.exerciseId}
                  unit={unit}
                  onPick={(exerciseId) => swap(slot.slotId, exerciseId)}
                />
                <span className="text-dim font-mono text-[10.5px] whitespace-nowrap">
                  {slot.targetSets}×{slot.repRangeLow}-{slot.repRangeHigh}
                </span>
              </div>

              {swapped && (
                <p className="text-dim mb-1 text-[11px] leading-[1.45]">
                  Today only, instead of {planned.name}
                </p>
              )}

              {slot.progression ? (
                <p
                  className={`mb-2 text-[11px] leading-[1.45] ${slot.progression.action === 'HOLD' ? 'text-dim' : 'text-signal'}`}
                >
                  {slot.progression.reason}
                </p>
              ) : isFindingLoad(slot) ? (
                <StartingNote slot={slot} sets={sets} />
              ) : (
                slot.firstCue && (
                  <p className="text-faint mb-2 text-[11px] leading-[1.45]">{slot.firstCue}</p>
                )
              )}

              <LoadGuide slot={slot} sets={sets} exerciseName={slot.name} ramp={slot.warmup} />

              <SetGrid
                slot={slot}
                liftNames={
                  new Map(
                    [planned, ...planned.alternatives].map((lift) => [lift.exerciseId, lift.name]),
                  )
                }
                sets={sets}
                exerciseName={slot.name}
                unit={unit}
                onChange={(index, patch) => update(slot.slotId, index, patch)}
                onComplete={(index) => {
                  const result = completeSet(slot.slotId, index)
                  setRefusals((current) => ({
                    ...current,
                    [`${slot.slotId}:${index}`]: result.ok ? '' : result.reason,
                  }))
                  if (result.ok) startRest(slot)
                }}
                refusals={refusals}
                onUndo={(index) => undoSet(slot.slotId, index)}
              />
            </Card>
          )
        })}

        <Card className="flex justify-between">
          <div>
            <p className="text-dim text-[9.5px] font-semibold tracking-[0.14em] uppercase">Sets</p>
            <b className="font-mono text-lg tabular-nums">
              {stats.completed}/{stats.totalSets}
            </b>
          </div>
          <div className="text-right">
            <p className="text-dim text-[9.5px] font-semibold tracking-[0.14em] uppercase">
              Volume
            </p>
            <b className="font-mono text-lg tabular-nums">
              {Math.round(stats.volume).toLocaleString()} {unit.toLowerCase()}
            </b>
          </div>
        </Card>

        <Button variant="ghost" onClick={() => setFinishing(true)}>
          Finish &amp; rate the session
        </Button>
      </div>

      <RestTimer key={restId} rest={rest} onDismiss={() => setRest(null)} />

      <FinishSheet
        open={finishing}
        onOpenChange={setFinishing}
        sessionId={sessionId}
        userId={userId}
        dayName={dayName}
        muscles={muscles}
        slots={today.map(({ planned, sets }) => ({
          planned,
          alternatives: planned.alternatives,
          performedIds: sets
            .filter((set) => set.done)
            .map((set) => set.exerciseId ?? planned.exerciseId),
        }))}
        jointPainPlans={jointPainPlans}
        weekIndex={weekIndex}
        totalWeeks={totalWeeks}
        experience={experience}
      />
    </>
  )
}

/** What to lift on a new lift, and why the weight just moved. */
function StartingNote({ slot, sets }: { slot: SlotInput; sets: readonly LoggedSet[] }) {
  const { repRangeLow, repRangeHigh, targetRir, unit } = slot
  const next = sets.findIndex((set) => !set.done)
  const started = sets.some((set) => set.done && !isOtherLift(slot, set))
  if (next === -1) return null

  const { weight, fit } = suggestedSet(slot, sets, next)
  const moved = `${weight} ${unit.toLowerCase()}`
  const change =
    fit === 'TOO_LIGHT'
      ? `That was light for ${repRangeLow}-${repRangeHigh} reps. Go up to ${moved}.`
      : fit === 'TOO_HEAVY'
        ? `That was heavy for ${repRangeLow}-${repRangeHigh} reps. Come down to ${moved}.`
        : null

  return (
    <p
      className={`mb-2 text-[11px] leading-[1.45] ${change ? 'text-signal' : 'text-dim'}`}
      role="status"
    >
      {change ??
        (started
          ? 'That weight suits. Stay there.'
          : weight !== undefined
            ? `Your imported history points to ${moved}. Stop ${targetRir} ${targetRir === 1 ? 'rep' : 'reps'} short, and the next set follows from this one.`
            : `New lift. Pick a weight you could lift ${repRangeLow + targetRir} to ${repRangeHigh + targetRir} times, and stop ${targetRir} ${targetRir === 1 ? 'rep' : 'reps'} short.`)}
    </p>
  )
}

function SyncBadge({ state }: { state: SyncState }) {
  const copy = {
    synced: 'Saved',
    pending: 'Saving',
    offline: 'Offline · saved on this phone',
    unstored: 'Not saved · keep this open',
    blocked: 'Saved on this phone',
  }
  const tone = {
    synced: 'text-faint',
    pending: 'text-dim',
    offline: 'text-warn',
    unstored: 'text-warn',
    blocked: 'text-warn',
  }

  return (
    <p
      className={`flex-none text-[9.5px] tracking-[0.08em] uppercase ${tone[state]}`}
      role="status"
    >
      {copy[state]}
    </p>
  )
}
