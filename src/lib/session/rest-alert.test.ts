// @vitest-environment happy-dom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** The id of the workout these rests belong to. */
const SESSION = 'session'

const MORE = '15 seconds more rest'
const LESS = '15 seconds less rest'

let root: Root
let page: HTMLElement
let starts: number[]
let vibrate: ReturnType<typeof vi.fn>
let release: ReturnType<typeof vi.fn>
let request: ReturnType<typeof vi.fn>

class FakeAudio {
  state = 'suspended'
  currentTime = 0
  destination = {}
  resume = async () => {
    this.state = 'running'
  }
  createGain = () => ({
    gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
    connect: vi.fn(),
  })
  createOscillator = () => ({
    frequency: { value: 0 },
    connect: (next: unknown) => next,
    start: (at: number) => starts.push(at),
    stop: vi.fn(),
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('AudioContext', FakeAudio)
  starts = []
  vibrate = vi.fn()
  release = vi.fn(async () => {})
  request = vi.fn(async () => ({ release }))
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
  Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })
})

afterEach(() => {
  act(() => root.unmount())
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
})

/** A freshly opened page, with nothing in memory from the one before. */
async function openWorkout(sessionId = SESSION) {
  vi.resetModules()
  const { prepareRestSound } = await import('./rest-alert')
  const { RestTimer } = await import('@/components/session/rest-timer')
  prepareRestSound()
  page = document.createElement('div')
  root = createRoot(page)
  const { useRest } = await import('./use-rest')
  let start = (_seconds: number) => {}
  const Workout = () => {
    const { rest, startRest, setRest } = useRest(sessionId)
    start = (seconds) => startRest({ seconds })
    return createElement(RestTimer, {
      key: rest?.startedAt,
      rest,
      next: 'Bench',
      onChange: setRest,
    })
  }
  await act(async () => root.render(createElement(Workout)))
  return { start: (seconds: number) => act(async () => start(seconds)) }
}

async function startRest() {
  const { start } = await openWorkout()
  await start(120)
}

const wait = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000))
const press = (name: string) =>
  act(async () => {
    const buttons = [...page.querySelectorAll('button')]
    buttons.find((b) => (b.getAttribute('aria-label') ?? b.textContent) === name)?.click()
  })

describe('when rest ends', () => {
  it('beeps twice and vibrates once, and not again', async () => {
    await startRest()
    await wait(119)
    expect(vibrate).not.toHaveBeenCalled()

    await wait(2)
    expect(vibrate).toHaveBeenCalledTimes(1)
    expect(starts).toHaveLength(2)
    expect(page.textContent).toContain('Rest is up')

    await wait(300)
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('waits for the extra time', async () => {
    await startRest()
    await wait(110)
    await press(MORE)
    await press(MORE)
    expect(page.textContent).toContain('0:40')
    await wait(39)
    expect(vibrate).not.toHaveBeenCalled()
    await wait(2)
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('counts added time from the tap once rest is up, and alerts again', async () => {
    await startRest()
    await wait(180)
    await press(MORE)
    expect(page.textContent).toContain('0:15')
    await wait(16)
    expect(vibrate).toHaveBeenCalledTimes(2)
  })

  it('stays quiet after a skip', async () => {
    await startRest()
    await wait(60)
    await press('Skip')
    await wait(120)
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('ends sooner with time taken off, and at once when less than that is left', async () => {
    await startRest()
    await wait(90)
    await press(LESS)
    expect(page.textContent).toContain('0:15')
    expect(vibrate).not.toHaveBeenCalled()
    await wait(5)
    await press(LESS)
    await wait(1)
    expect(page.textContent).toContain('Rest is up')
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('stays quiet when the phone was asleep as rest ended', async () => {
    await startRest()
    await wait(10)
    vi.setSystemTime(Date.now() + 300_000)
    await wait(1)
    expect(page.textContent).toContain('Rest is up')
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('stays quiet when turned off, and remembers that', async () => {
    await startRest()
    await press('Rest alert')
    await wait(121)
    expect(vibrate).not.toHaveBeenCalled()
    expect(starts).toHaveLength(0)
    act(() => root.unmount())

    await startRest()
    expect(page.querySelector('[aria-label="Rest alert"]')?.getAttribute('aria-pressed')).toBe(
      'false',
    )
  })

  it('still counts down in a browser that refuses all of it', async () => {
    vi.stubGlobal('AudioContext', undefined)
    Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true })
    request.mockRejectedValue(new DOMException('No', 'NotAllowedError'))
    await startRest()
    await wait(121)
    expect(page.textContent).toContain('Rest is up')
  })
})

describe('a rest after the page is closed and opened again', () => {
  it('goes on from where it is, with the time that was added', async () => {
    await startRest()
    await press(MORE)
    act(() => root.unmount())
    await vi.advanceTimersByTimeAsync(35_000)

    await openWorkout()
    expect(page.textContent).toContain('1:40')
    await wait(101)
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('says it is up, without a late alert, when it ended meanwhile', async () => {
    await startRest()
    act(() => root.unmount())
    await vi.advanceTimersByTimeAsync(200_000)

    await openWorkout()
    await wait(1)
    expect(page.textContent).toContain('Rest is up')
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('is gone once skipped, and never shows in another workout', async () => {
    await startRest()
    act(() => root.unmount())
    await openWorkout('another')
    expect(page.querySelector('button')).toBeNull()
    act(() => root.unmount())

    await openWorkout()
    await press('Skip')
    act(() => root.unmount())
    await openWorkout()
    expect(page.querySelector('button')).toBeNull()
  })

  it('still runs where storage is refused', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('No', 'SecurityError')
    })
    await startRest()
    await wait(121)
    expect(vibrate).toHaveBeenCalledTimes(1)
  })
})

describe('the screen', () => {
  it('stays on until rest is up', async () => {
    await startRest()
    expect(request).toHaveBeenCalledTimes(1)
    await wait(100)
    expect(release).not.toHaveBeenCalled()
    await wait(21)
    expect(release).toHaveBeenCalledTimes(1)
  })

  it('is held again after switching away and back', async () => {
    await startRest()
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(request).toHaveBeenCalledTimes(2)
  })
})
