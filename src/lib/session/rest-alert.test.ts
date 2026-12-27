// @vitest-environment happy-dom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const REST = { seconds: 120, label: 'Rest — Bench' }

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

/** A freshly opened page on which a set has just been ticked. */
async function startRest() {
  vi.resetModules()
  const { prepareRestSound } = await import('./rest-alert')
  const { RestTimer } = await import('@/components/session/rest-timer')
  prepareRestSound()
  page = document.createElement('div')
  root = createRoot(page)
  const show = (rest: typeof REST | null) =>
    act(async () => root.render(createElement(RestTimer, { rest, onDismiss: () => {} })))
  await show(REST)
  return { skip: () => show(null) }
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

  it('waits for the extra thirty seconds', async () => {
    await startRest()
    await wait(110)
    await press('+30s')
    expect(page.textContent).toContain('0:40')
    await wait(39)
    expect(vibrate).not.toHaveBeenCalled()
    await wait(2)
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('counts thirty seconds from the tap once rest is up, and alerts again', async () => {
    await startRest()
    await wait(180)
    await press('+30s')
    expect(page.textContent).toContain('0:30')
    await wait(31)
    expect(vibrate).toHaveBeenCalledTimes(2)
  })

  it('stays quiet after a skip', async () => {
    const { skip } = await startRest()
    await wait(60)
    await skip()
    await wait(120)
    expect(vibrate).not.toHaveBeenCalled()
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
