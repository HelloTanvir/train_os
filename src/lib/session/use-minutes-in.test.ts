// @vitest-environment happy-dom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useMinutesIn } from './use-minutes-in'
import { readWaitingSession } from './waiting'

vi.mock('./waiting', () => ({ readWaitingSession: vi.fn() }))

const NOW = new Date('2027-01-02T10:00:00Z')
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000)

let root: Root
let shown: number | null

beforeAll(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
})

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  vi.mocked(readWaitingSession).mockResolvedValue(undefined)
  root = createRoot(document.createElement('div'))
})

afterEach(() => {
  act(() => root.unmount())
  vi.useRealTimers()
})

async function open(savedStart?: Date) {
  function Probe() {
    shown = useMinutesIn('session', savedStart?.toISOString())
    return null
  }
  act(() => root.render(createElement(Probe)))
  await act(() => vi.advanceTimersByTimeAsync(1))
}

describe('useMinutesIn', () => {
  it('counts from the start the server has, and goes on counting', async () => {
    await open(minutesAgo(12))
    expect(shown).toBe(12)

    await act(() => vi.advanceTimersByTimeAsync(60_000))
    expect(shown).toBe(13)
  })

  it('takes the start from the phone when the server has not heard of it', async () => {
    vi.mocked(readWaitingSession).mockResolvedValue({
      sessionId: 'session',
      userId: 'user',
      start: { programDayId: 'day', weekIndex: 1, startedAt: minutesAgo(7) },
    })
    await open()
    expect(shown).toBe(7)
  })

  it('says nothing when the start is not known', async () => {
    await open()
    expect(shown).toBeNull()
  })

  it('says nothing about a workout left open for hours', async () => {
    await open(minutesAgo(301))
    expect(shown).toBeNull()
  })

  it('does not go below zero when the phone clock is behind', async () => {
    await open(minutesAgo(-3))
    expect(shown).toBe(0)
  })
})
