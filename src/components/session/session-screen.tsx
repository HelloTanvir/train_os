'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ledger/button'
import { Card } from '@/components/ledger/card'
import { SeriesFrame, SeriesMark } from '@/components/ledger/series'
import { AddLiftSheet } from '@/components/session/add-lift-sheet'
import { CancelWorkout } from '@/components/session/cancel-workout'
import { DropAhead, DropSet } from '@/components/session/drop-set'
import { ExerciseSheet } from '@/components/session/exercise-sheet'
import { FinishSheet } from '@/components/session/finish-sheet'
import { LiftHistory } from '@/components/session/lift-history'
import { LiftNote } from '@/components/session/lift-note'
import { LoadGuide } from '@/components/session/load-guide'
import { RestTimer } from '@/components/session/rest-timer'
import { SetEntry } from '@/components/session/set-entry'
import { ShortDaySheet } from '@/components/session/short-day-sheet'
import { SwappedToday } from '@/components/session/swapped-today'
import { SwapSheet } from '@/components/session/swap-sheet'
import { useOfflineCopy } from '@/lib/offline/use-offline-copy'
import { formatDuration, joinNames } from '@/lib/format'
import { dropSlotId, dropSlotOf, isDropSlot } from '@/lib/session/drop-slots'
import { isExtraSlot, type LiftOption } from '@/lib/session/extra-lifts'
import { useExtraLifts } from '@/lib/session/use-extra-lifts'
import type { SessionSlotView } from '@/lib/session/session-slots'
import {
  dropAhead,
  isFindingLoad,
  isOtherLift,
  slotToday,
  suggestedDrop,
  suggestedSet,
  useSessionLog,
  type LoggedSet,
  type SlotInput,
} from '@/lib/session/use-session-log'
import { nextSlot, restAfter } from '@/lib/session/next-set'
import { isLoggedLate, LONGEST_WORKOUT_MINUTES } from '@/lib/session/late'
import { prepareRestSound } from '@/lib/session/rest-alert'
import { useGlide } from '@/lib/session/use-glide'
import { useMinutesIn } from '@/lib/session/use-minutes-in'
import type { SyncState } from '@/lib/session/use-set-sync'
import { useRest } from '@/lib/session/use-rest'
import { useRealtimeRows } from '@/lib/session/use-realtime'
import { sessionPath } from '@/lib/session/waiting'
import { MAX_DROPS } from '@/lib/program/drop-sets'
import { groupSeries } from '@/lib/program/series'
import { SUPERSET_TRANSITION_SECONDS } from '@/lib/program/supersets'
import type { WorkingSet } from '@/lib/training/e1rm'
import { restForEffort } from '@/lib/training/rest'
import type { JointPainPlan } from '@/lib/program/adjust'
import type { LiftSwapSummary } from '@/lib/program/autoregulation'
import type { Experience, JointAnswer, Unit } from '@/lib/validation/domain'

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
  startedAt,
  dayName,
  weekIndex,
  experience,
  plannedSlots,
  plannedNow,
  liftOptions,
  jointPainPlans,
  unit,
  totalWeeks,
}: {
  sessionId: string
  userId: string
  /** Missing until the server has the workout. */
  startedAt: string | undefined
  dayName: string
  weekIndex: number
  totalWeeks: number
  experience: Experience
  /** The day's slots, then any lift already added to it. */
  plannedSlots: SessionSlotView[]
  /** What the plan has for this day now, which a swap may have changed since this began. */
  plannedNow: readonly string[]
  liftOptions: LiftOption[]
  jointPainPlans: Record<JointAnswer, JointPainPlan<LiftSwapSummary>> | null
  unit: Unit
}) {
  const router = useRouter()
  const { slots, ready, addLift, removeLift } = useExtraLifts(
    sessionId,
    weekIndex,
    plannedSlots,
    liftOptions,
  )
  const loggable = useMemo(
    () => [
      ...slots,
      ...slots.filter((slot) => slot.hasDropSet || slot.loggedDrops.length > 0).map(dropSlotOf),
    ],
    [slots],
  )
  const {
    log,
    knownClientIds,
    prepareRefresh,
    syncState,
    update,
    completeSet,
    completeDrop,
    undoSet,
    swapLift,
    splitSuperset,
    addSet,
    resize,
    drain,
    stats,
  } = useSessionLog(sessionId, loggable, ready)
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
      if (row['status'] === 'ABANDONED') router.replace('/today')
    },
    [refresh, router],
  )
  useRealtimeRows({ table: 'Session', filter: `id=eq.${sessionId}`, onChange: onSessionChange })

  // The same, heard from the server's answer to a set.
  useEffect(() => {
    if (syncState === 'gone') router.replace('/today')
  }, [router, syncState])

  const { rest, startRest, setRest } = useRest(sessionId)
  const minutesIn = useMinutesIn(sessionId, startedAt)
  const isLate = isLoggedLate(minutesIn)
  const [refusals, setRefusals] = useState<Record<string, string>>({})
  // Bumped after every set, whether or not a rest follows it, to bring the next one into view.
  const [restId, setRestId] = useState(0)
  const [finishing, setFinishing] = useState(false)

  // The lift open for logging. Null follows the workout: the first one with a set left.
  const [openedId, setOpenedId] = useState<string | null>(null)
  // Closed by a tap, which leaves every lift closed until one is opened or a set moves on to it.
  const [isClosed, setIsClosed] = useState(false)
  const openCard = useRef<HTMLDivElement>(null)
  const logRow = useRef<HTMLDivElement>(null)

  const today = slots.map((planned) => {
    const slotLog = log.find((entry) => entry.slotId === planned.slotId)
    const slot = slotToday(planned, slotLog)
    return {
      planned,
      supersetGroup: planned.supersetGroup,
      slot: slotLog?.isSplit ? { ...slot, supersetGroup: null } : slot,
      sets: slotLog?.sets ?? [],
      drops: log.find((entry) => entry.slotId === dropSlotId(planned.slotId))?.sets ?? [],
    }
  })
  // A shortened workout leaves some lifts without a set to do.
  const shown = today.filter(({ sets }) => sets.length > 0)
  const leftOut = today.filter(({ sets }) => sets.length === 0)
  const isShortened = log.some((entry) => !isDropSlot(entry.slotId) && (entry.extraSets ?? 0) < 0)
  const wholeWorkout = today.map(({ planned, slot, sets }) => ({
    ...slot,
    // The first thing to go when time is short.
    hasDropSet: false,
    restSeconds: restForEffort(slot.restSeconds, slot.targetRir),
    sets: Math.max(planned.targetSets, sets.length),
    done: sets.filter((set) => set.done).length,
  }))
  const progress = shown.map(({ slot, sets, drops }) => ({ ...slot, sets, drops }))
  const openId = openedId ?? (progress.find(isDropDue) ?? nextSlot(progress))?.slotId

  const openLift = (slotId: string | null) => {
    setOpenedId(slotId)
    setIsClosed(false)
  }

  // The lift that opens can be off screen, and the buttons that logged the last one are gone. A lift
  // opened by its own name keeps the focus there.
  useEffect(() => {
    const card = openCard.current
    if (openedId && card && !card.contains(document.activeElement)) {
      card.focus({ preventScroll: true })
    }
  }, [openedId, isClosed])

  // Every set can make the card taller and starts a rest, whose bar covers the bottom of the screen.
  useLayoutEffect(() => {
    if (openedId && openCard.current) showLift(openCard.current, logRow.current)
  }, [openedId, isClosed, restId])

  // After the scroll above, so that both are one movement.
  const glide = useGlide<HTMLDivElement>()

  /** After a set: opens whatever comes next, and rests for as long as that needs. */
  const moveOn = (slotId: string, index: number, { weight, reps, rir }: WorkingSet) => {
    const after = progress.map((slot) => {
      if (slot.slotId !== slotId) return slot
      const logged = {
        done: true,
        exerciseId: slot.exerciseId,
        weight: String(weight),
        reps: String(reps),
        rir: String(rir),
      }
      return {
        ...slot,
        sets: slot.sets.map((set, at) => (at === index ? { ...set, ...logged } : set)),
      }
    })
    const done = after.find((slot) => slot.slotId === slotId)
    // A drop follows its set straight away, so there is no rest before it.
    if (done && isDropDue(done)) {
      openLift(slotId)
      setRest(null)
      setRestId((current) => current + 1)
      return
    }
    leave(after, slotId)
  }

  /** Goes on from a lift with nothing left to do on it now. */
  const leave = (after: typeof progress, slotId: string) => {
    const done = after.find((slot) => slot.slotId === slotId)
    const next = nextSlot(after, slotId)
    openLift(next?.slotId ?? null)
    if (!done || !next) {
      setRest(null)
      return
    }

    setRestId((current) => current + 1)
    if (isLate) return
    prepareRestSound()
    startRest(restAfter(after, done, next, SUPERSET_TRANSITION_SECONDS))
  }

  // The open lift, which the user may have picked over the one that was due.
  const opened = progress.find((slot) => slot.slotId === openId)
  const upNext = opened?.sets.some((set) => !set.done) ? opened : nextSlot(progress, openId)

  const missedLifts = today.flatMap(({ planned, slot, sets }) =>
    sets
      .filter((set) => set.done)
      .flatMap((set) => {
        const lift =
          [planned, ...planned.alternatives].find((entry) => entry.exerciseId === set.exerciseId) ??
          slot
        return Number(set.reps) < lift.repRangeLow ? [lift.name] : []
      }),
  )

  const inUse = new Set(today.map(({ slot }) => slot.exerciseId))

  const swap = (slotId: string, exerciseId: string) => {
    swapLift(slotId, exerciseId)
    // A weight typed for the drop was for the lift before.
    today
      .find(({ slot }) => slot.slotId === slotId)
      ?.drops.forEach((set, at) => {
        if (!set.done) update(dropSlotId(slotId), at, { weight: '' })
      })
    setRefusals((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith(`${slotId}:`))),
    )
  }

  /** Stays on the open lift while it has a set left. */
  const shorten = (setsBySlot: ReadonlyMap<string, number>, drops = 0) => {
    resize(
      new Map([
        ...setsBySlot,
        ...today.map(({ slot }) => [dropSlotId(slot.slotId), drops] as const),
      ]),
    )
    const after = wholeWorkout.map((slot) => ({
      ...slot,
      sets: Array.from({ length: setsBySlot.get(slot.slotId) ?? slot.sets }, (_, at) => ({
        done: at < slot.done,
      })),
    }))
    const current = after.find((slot) => slot.slotId === openId)
    const next = current?.sets.some((set) => !set.done) ? current : nextSlot(after, openId)
    setOpenedId((id) => (id === null ? null : (next?.slotId ?? null)))
    if (!next) setRest(null)
  }

  return (
    <>
      <div className="border-line bg-ink sticky top-0 z-10 -mx-5 border-b px-5 pt-4 pb-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <div>
            <div className="text-dim flex gap-1 text-[11px] font-semibold">
              <p>
                {stats.completed} of {stats.totalSets} sets done
              </p>
              {minutesIn !== null && minutesIn <= LONGEST_WORKOUT_MINUTES && (
                <p>· {minutesIn} min in</p>
              )}
            </div>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-[-0.02em]">{dayName}</h1>
          </div>
          <SyncBadge state={syncState} />
        </div>
        <div
          aria-hidden
          className="bg-signal absolute bottom-[-2px] left-0 h-[3px] transition-[width] duration-300"
          style={{ width: `${(stats.completed / Math.max(stats.totalSets, 1)) * 100}%` }}
        />
      </div>

      <div {...glide} data-glide className="mt-4 pb-28">
        {syncState === 'blocked' && (
          <p className="text-warn mb-3 text-[11.5px] leading-[1.5]" role="status">
            Another workout is open on a different device. This one stays on this phone until you
            finish it. Both are kept.
          </p>
        )}
        {isLate && (
          <p className="text-dim mb-3 text-[12.5px] leading-[1.5]" role="status">
            You are logging this later, so the rest timer is off. Enter what you did.
          </p>
        )}
        <ShortDaySheet lifts={wholeWorkout} onPick={(setsBySlot) => shorten(setsBySlot)} />
        {inSeries(shown, ({ planned, slot, sets, drops }, mark) => {
          const isOpen = slot.slotId === openId && !isClosed
          const header = {
            ...{ slot, sets, mark, isOpen },
            hasDrop: slot.canDrop && drops.length > 0,
            onToggle: () => (isOpen ? setIsClosed(true) : openLift(slot.slotId)),
          }
          if (!isOpen) return <LiftCard key={slot.slotId} {...header} />

          const swapped = slot.exerciseId !== planned.exerciseId
          const partners = shown
            .filter(
              (other) =>
                planned.supersetGroup !== null &&
                other.planned !== planned &&
                other.planned.supersetGroup === planned.supersetGroup,
            )
            .map((other) => other.slot)
          const isSplit = slot.supersetGroup === null
          const index = sets.findIndex((set) => !set.done)
          const dropId = dropSlotId(slot.slotId)
          const dropAt = drops.findIndex((set) => !set.done)
          const dropDue = isDropDue({ ...slot, sets, drops })
          const nextDrop = slot.canDrop ? dropAhead(slot, sets, drops) : null

          return (
            <LiftCard key={slot.slotId} {...header} ref={openCard}>
              {/* A drop has no rest to read or choose in, and its own instruction. */}
              <p hidden={dropDue} className="text-dim text-[12.5px] leading-[1.45]">
                {Math.min(slot.targetSets, sets.length)} sets of {slot.repRangeLow}-
                {slot.repRangeHigh} reps. Stop with {slot.targetRir}{' '}
                {slot.targetRir === 1 ? 'rep' : 'reps'} left.
                {slot.supersetGroup === null && ` Rest about ${formatDuration(slot.restSeconds)}.`}
                {slot.canDrop && index >= 0 && dropAt >= 0 && ' Then a drop set.'}
              </p>
              {partners.length > 0 && !isSplit && !dropDue && (
                <p className="text-ok mt-1 text-[11.5px] leading-[1.45]">
                  In turn with {joinNames(partners.map((lift) => lift.name))}.
                </p>
              )}
              {isExtraSlot(slot.slotId) && (
                <p className="text-dim mt-1 text-[11.5px] leading-[1.45]">Added for today</p>
              )}
              {swapped && (
                <SwappedToday
                  key={`swapped ${slot.exerciseId}`}
                  planned={planned}
                  current={slot}
                  isKept={plannedNow.includes(slot.exerciseId)}
                />
              )}

              {/* One line that scrolls sideways when a fourth button or a small phone needs it. */}
              <div
                hidden={dropDue}
                className="mt-2 flex [scrollbar-width:none] gap-2 overflow-x-auto py-1 *:w-auto *:flex-none *:grow *:whitespace-nowrap"
              >
                <ExerciseSheet guide={slot.guide} />
                <LiftHistory lift={slot} unit={unit} />
                {partners.length > 0 && (
                  <Button
                    variant="quiet"
                    size="chip"
                    className="min-h-11 text-[12.5px]"
                    onClick={() => {
                      openLift(slot.slotId)
                      splitSuperset(
                        [slot, ...partners].map((lift) => lift.slotId),
                        !isSplit,
                      )
                    }}
                  >
                    {isSplit ? 'Do them in turn' : 'One at a time today'}
                  </Button>
                )}
                {!isExtraSlot(slot.slotId) && (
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
                )}
              </div>

              <div hidden={dropDue} key={slot.exerciseId}>
                <LiftNote
                  exerciseId={slot.exerciseId}
                  name={slot.name}
                  userId={userId}
                  saved={slot.note}
                />
              </div>

              {slot.progression && !(index >= 0 && suggestedSet(slot, sets, index).fit) ? (
                <p
                  className={`mb-2 text-[11.5px] leading-[1.45] ${slot.progression.action === 'HOLD' ? 'text-dim' : 'text-signal'}`}
                >
                  {slot.progression.reason}
                </p>
              ) : (
                (slot.progression || isFindingLoad(slot)) && (
                  <StartingNote slot={slot} sets={sets} />
                )
              )}

              <LoadGuide slot={slot} sets={sets} exerciseName={slot.name} ramp={slot.warmup} />

              {dropDue && <div className="h-3" />}
              {nextDrop !== null && <DropAhead weight={nextDrop} unit={unit} />}

              <SetEntry
                logRef={logRow}
                slot={slot}
                liftNames={
                  new Map(
                    [planned, ...planned.alternatives].map((lift) => [lift.exerciseId, lift.name]),
                  )
                }
                sets={sets}
                exerciseName={slot.name}
                unit={unit}
                refusal={refusals[`${slot.slotId}:${index}`]}
                onChange={(at, patch) => update(slot.slotId, at, patch)}
                onComplete={(at, repsLeft) => {
                  const result = completeSet(slot.slotId, at, repsLeft)
                  setRefusals((current) => ({
                    ...current,
                    [`${slot.slotId}:${at}`]: result.ok ? '' : result.reason,
                  }))
                  if (result.ok) moveOn(slot.slotId, at, result.set)
                }}
                onUndo={(at) => {
                  openLift(slot.slotId)
                  undoSet(slot.slotId, at)
                }}
              />
              <DropSet
                key={`${slot.exerciseId}:${dropAt}`}
                logRef={logRow}
                slot={slot}
                drops={drops}
                suggested={dropDue ? suggestedDrop(slot, sets, drops, dropAt) : null}
                unit={unit}
                refusal={refusals[`${dropId}:${dropAt}`]}
                onChange={(weight) => update(dropId, dropAt, { weight })}
                onComplete={(reps) => {
                  const result = completeDrop(slot.slotId, dropAt, reps)
                  setRefusals((current) => ({
                    ...current,
                    [`${dropId}:${dropAt}`]: result.ok ? '' : result.reason,
                  }))
                  if (!result.ok) return
                  // The second drop, if one was asked for, goes on from this one.
                  const left = drops.map((set, at) =>
                    at === dropAt ? { ...set, done: true, weight: String(result.set.weight) } : set,
                  )
                  const after = { ...slot, sets, drops: left }
                  if (isDropDue(after)) openLift(slot.slotId)
                  else {
                    leave(
                      progress.map((lift) => (lift.slotId === slot.slotId ? after : lift)),
                      slot.slotId,
                    )
                  }
                }}
                onUndo={(at) => {
                  openLift(slot.slotId)
                  setRest(null)
                  undoSet(dropId, at)
                }}
                onSkip={() => {
                  resize(new Map([[dropId, 0]]))
                  leave(progress, slot.slotId)
                }}
                onSecond={(wanted) => {
                  openLift(slot.slotId)
                  resize(new Map([[dropId, wanted ? MAX_DROPS : 1]]))
                }}
              />
              {isExtraSlot(slot.slotId) && !sets.some((set) => set.done) && (
                <Button
                  variant="ghost"
                  className="mt-2.5"
                  onClick={() => {
                    openLift(null)
                    removeLift(slot.exerciseId)
                  }}
                >
                  Remove this lift
                </Button>
              )}
              {index === -1 && slot.hasDropSet && slot.canDrop && drops.length === 0 && (
                <Button
                  variant="ghost"
                  className="mt-2.5"
                  onClick={() => {
                    openLift(slot.slotId)
                    resize(new Map([[dropId, 1]]))
                  }}
                >
                  Do the drop set
                </Button>
              )}
              {index === -1 && !dropDue && (
                <Button
                  variant="ghost"
                  className="mt-2.5"
                  onClick={() => {
                    openLift(slot.slotId)
                    addSet(slot.slotId)
                  }}
                >
                  Add a set
                </Button>
              )}
            </LiftCard>
          )
        })}

        {isShortened && (
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-dim text-[12.5px] leading-[1.45]">
              {leftOut.length > 0
                ? `Left out today: ${joinNames(leftOut.map(({ slot }) => slot.name))}.`
                : 'Fewer sets today.'}
            </p>
            <Button
              variant="quiet"
              size="chip"
              className="min-h-11 w-auto flex-none text-[12.5px]"
              onClick={() =>
                shorten(new Map(wholeWorkout.map((lift) => [lift.slotId, lift.sets])), 1)
              }
            >
              Do the full workout
            </Button>
          </div>
        )}
        <AddLiftSheet
          options={liftOptions.filter((option) => !inUse.has(option.id))}
          onAdd={(option) => openLift(addLift(option))}
        />
        <Button
          variant={stats.completed === stats.totalSets ? 'primary' : 'ghost'}
          onClick={() => setFinishing(true)}
        >
          Finish workout
        </Button>
        <div className="mt-2.5">
          <CancelWorkout sessionId={sessionId} setsDone={stats.completed} />
        </div>
      </div>

      <RestTimer rest={rest} next={upNext && describeNext(upNext, unit)} onChange={setRest} />

      <FinishSheet
        open={finishing}
        onOpenChange={setFinishing}
        sessionId={sessionId}
        userId={userId}
        dayName={dayName}
        summary={`${stats.completed} of ${stats.totalSets} sets · ${Math.round(stats.volume).toLocaleString()} ${unit.toLowerCase()} lifted`}
        slots={today
          .filter(({ slot }) => !isExtraSlot(slot.slotId))
          .map(({ planned, sets }) => ({
            planned,
            alternatives: planned.alternatives,
            performedIds: sets
              .filter((set) => set.done)
              .map((set) => set.exerciseId ?? planned.exerciseId),
          }))}
        extraLifts={today
          .filter(({ slot, sets }) => isExtraSlot(slot.slotId) && sets.some((set) => set.done))
          .map(({ slot }) => slot)}
        missedLifts={[...new Set(missedLifts)]}
        jointPainPlans={jointPainPlans}
        weekIndex={weekIndex}
        totalWeeks={totalWeeks}
        experience={experience}
        isLate={isLate}
      />
    </>
  )
}

/** The day's lifts, with a frame around the ones done in turn. */
function inSeries<
  Lift extends { supersetGroup: string | null; planned: SessionSlotView; slot: SessionSlotView },
>(lifts: readonly Lift[], renderLift: (lift: Lift, mark: string) => ReactNode) {
  return groupSeries(lifts).map(({ name, lifts: members }) => (
    <SeriesFrame
      key={members[0]?.slot.planned.slotId}
      name={name}
      isSplit={members.some(({ slot: lift }) => lift.slot.supersetGroup === null)}
      className="mt-3 mb-4"
    >
      {members.map(({ slot: lift, mark }) => renderLift(lift, mark))}
    </SeriesFrame>
  ))
}

/**
 * Scrolls the open lift's superset to the top so the lifts taking turns stay in view, or only the
 * lift when that is too tall, or its log buttons above the rest bar when neither fits: logging the
 * next set must never need a scroll first. It jumps there, and `useGlide` draws the way.
 */
function showLift(card: HTMLElement, logRow: HTMLElement | null) {
  const screen = card.closest('main')
  const series = card.closest('[data-series]') ?? card
  if (logRow && screen) {
    const headerHeight = parseFloat(getComputedStyle(screen).scrollPaddingTop)
    const restBarHeight = parseFloat(getComputedStyle(logRow).scrollMarginBottom)
    const bottom = logRow.getBoundingClientRect().bottom
    const room = screen.clientHeight - headerHeight - restBarHeight
    const top = [series, card].find((part) => bottom - part.getBoundingClientRect().top <= room)
    if (top) top.scrollIntoView({ block: 'start' })
    else logRow.scrollIntoView({ block: 'end' })
    return
  }
  card.scrollIntoView({ block: 'start' })
}

/** The next set of a lift, so its weight can be loaded during the rest before it. */
function describeNext(slot: SessionSlotView & { sets: readonly LoggedSet[] }, unit: Unit): string {
  const index = slot.sets.findIndex((set) => !set.done)
  const suggested = suggestedSet(slot, slot.sets, index)
  const weight = slot.sets[index]?.weight || suggested.weight
  const reps = slot.sets[index]?.reps || suggested.reps
  const numbers = weight && reps ? ` · ${weight} ${unit.toLowerCase()} × ${reps}` : ''
  return `${slot.name}, set ${index + 1}${numbers}`
}

/** Whether a drop is the next thing to do on a lift: its sets are done, and it can go lighter. */
function isDropDue(
  slot: SessionSlotView & { sets: readonly LoggedSet[]; drops: readonly LoggedSet[] },
): boolean {
  const { sets, drops } = slot
  const index = drops.findIndex((set) => !set.done)
  return (
    slot.canDrop &&
    index >= 0 &&
    sets.length > 0 &&
    sets.every((set) => set.done) &&
    suggestedDrop(slot, sets, drops, index) !== null
  )
}

/**
 * One lift: its name, what it asks for and how far along it is, which a tap opens and another tap
 * closes. The children are what an open lift shows.
 */
function LiftCard({
  slot,
  sets,
  mark,
  hasDrop,
  isOpen,
  onToggle,
  ref,
  children,
}: {
  slot: SessionSlotView
  sets: readonly LoggedSet[]
  mark: string
  hasDrop: boolean
  isOpen: boolean
  onToggle: () => void
  ref?: Ref<HTMLDivElement>
  children?: ReactNode
}) {
  const done = sets.filter((set) => set.done).length
  const finished = done === sets.length

  return (
    <Card
      ref={ref}
      data-glide
      className={`relative p-0 transition-colors duration-300 outline-none ${isOpen ? 'border-signal' : 'mb-2'}`}
      {...(isOpen && { 'data-open': true, role: 'group', 'aria-label': slot.name, tabIndex: -1 })}
    >
      <h2>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={onToggle}
          className="flex min-h-14 w-full items-center gap-1 px-4 py-2.5 text-left"
        >
          <SeriesMark mark={mark} />
          <span
            className={`flex-1 ${
              isOpen
                ? 'text-[19px] leading-tight font-extrabold'
                : `text-[14.5px] font-semibold ${finished ? 'text-dim' : ''}`
            }`}
          >
            {slot.name}
            {!isOpen && (
              <span className="text-dim block text-[11.5px] font-normal">
                {Math.min(slot.targetSets, sets.length)} × {slot.repRangeLow}-{slot.repRangeHigh}
                {hasDrop ? ' · drop set' : ''}
              </span>
            )}
          </span>
          {!isOpen && (
            <span
              className={`flex-none font-mono text-[12.5px] ${finished ? 'text-signal' : 'text-dim'}`}
            >
              {finished ? '✓ done' : `${done} of ${sets.length}`}
            </span>
          )}
          <ChevronDown
            size={16}
            aria-hidden
            className={`text-dim ml-1 flex-none transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </h2>
      {isOpen && (
        <div data-glide className="px-4 pb-4">
          {children}
        </div>
      )}
    </Card>
  )
}

/** What to lift while a lift is finding its weight, and why that just moved. */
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
      className={`mb-2 text-[11.5px] leading-[1.45] ${change ? 'text-signal' : 'text-dim'}`}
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
    gone: 'Removed',
  }
  const tone = {
    synced: 'text-faint',
    pending: 'text-dim',
    offline: 'text-warn',
    unstored: 'text-warn',
    blocked: 'text-warn',
    gone: 'text-warn',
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
