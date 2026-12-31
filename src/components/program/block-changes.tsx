import { humanise, joinNames } from '@/lib/format'
import type { BlockChange } from '@/lib/insights/block-review'

/** Everything that made a block differ from its plan, week by week, each with its reason. */
export function BlockChanges({ changes }: { changes: readonly BlockChange[] }) {
  if (changes.length === 0) {
    return (
      <p className="text-dim mt-1.5 text-[12.5px] leading-[1.55]">
        Nothing. The block has run as it was planned.
      </p>
    )
  }

  return (
    <ul className="mt-1">
      {changes.map((change, index) => (
        <li key={index} className="border-line border-b py-2.5 last:border-b-0">
          <div className="text-dim font-mono text-[10.5px]">Week {change.week}</div>
          <Change change={change} />
        </li>
      ))}
    </ul>
  )
}

function Change({ change }: { change: BlockChange }) {
  switch (change.kind) {
    case 'LIFTS':
      return (
        <>
          <Title>{change.swaps.length > 0 ? 'Lifts swapped' : 'Lifts taken out'}</Title>
          <Reason>{change.reason ?? 'No reason was stored for this change.'}</Reason>
          <LiftList {...change} />
        </>
      )
    case 'SETS': {
      const count = Math.abs(change.change)
      const muscles = joinNames(change.muscles.map((muscle) => humanise(muscle).toLowerCase()))
      const each = change.muscles.length > 1 ? ' each' : ''
      return (
        <>
          <Title>
            {change.dayName}: {count} set{count === 1 ? '' : 's'}
            {each} {change.change > 0 ? 'added for' : 'cut from'} {muscles}
          </Title>
          <Reason>Your feedback the week before: {change.reason}.</Reason>
        </>
      )
    }
    case 'ONE_DAY_SWAP':
      return (
        <>
          <Title>{change.dayName}: swapped for that day only</Title>
          <Reason>
            You did {joinNames(change.swaps.map(({ from, to }) => `${to} in place of ${from}`))}.
            The plan did not change.
          </Reason>
        </>
      )
    case 'DROPPED':
      return (
        <>
          <Title>{joinNames(change.dayNames)} dropped</Title>
          <Reason>
            You chose to drop {change.dayNames.length === 1 ? 'it' : 'them'} instead of moving the
            week back.
          </Reason>
        </>
      )
    case 'EARLY_DELOAD':
      return (
        <>
          <Title>Went straight to the easy week</Title>
          <Reason>
            You asked for it, so {change.missed} session{change.missed === 1 ? '' : 's'} before it{' '}
            {change.missed === 1 ? 'was' : 'were'} left out.
          </Reason>
        </>
      )
  }
}

/** Past this many, a list of lifts buries the changes after it. */
const LIFTS_SHOWN = 3

function LiftList({ swaps, removed }: Extract<BlockChange, { kind: 'LIFTS' }>) {
  const total = swaps.length + removed.length
  const list = (
    <ul className="text-dim mt-1 space-y-1 text-[12.5px] leading-[1.5]">
      {swaps.map(({ dayName, from, to }) => (
        <li key={`${dayName}-${from}`}>
          {dayName}: {from} → {to}
        </li>
      ))}
      {/* A change takes a lift out only when the ones it swapped in fill the time. */}
      {removed.map(({ dayName, name }) => (
        <li key={`${dayName}-${name}`}>
          {dayName}: {name} came out, because the new lifts take longer and it no longer fit
        </li>
      ))}
    </ul>
  )
  if (total <= LIFTS_SHOWN) return list

  return (
    <details>
      <summary className="text-signal cursor-pointer py-2 text-[12.5px] font-semibold">
        See all {total} lifts
      </summary>
      {list}
    </details>
  )
}

function Title({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-0.5 text-[13px] font-semibold">{children}</h2>
}

function Reason({ children }: { children: React.ReactNode }) {
  return <p className="text-dim mt-0.5 text-[12.5px] leading-[1.55]">{children}</p>
}
