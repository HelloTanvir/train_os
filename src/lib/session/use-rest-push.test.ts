// @vitest-environment happy-dom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useRestPush } from './use-rest-push'

const PHONE = 'https://web.push.apple.com/phone'

let root: Root
let hidden: boolean
let subscribed: boolean
let requests: { method: string; restId: string; seconds?: number; endpoint?: string }[]

function Probe({ endsAt }: { endsAt: number | null }) {
  useRestPush(endsAt)
  return null
}
const show = (endsAt: number | null) =>
  act(async () => root.render(createElement(Probe, { endsAt })))
const wait = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000))
const inSeconds = (seconds: number) => Date.now() + seconds * 1000
const setHidden = (next: boolean) =>
  act(async () => {
    hidden = next
    document.dispatchEvent(new Event('visibilitychange'))
  })
const methods = () => requests.map((request) => request.method)

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  hidden = false
  subscribed = true
  requests = []
  Object.defineProperty(document, 'hidden', { get: () => hidden, configurable: true })
  const pushManager = { getSubscription: async () => (subscribed ? { endpoint: PHONE } : null) }
  Object.defineProperty(navigator, 'serviceWorker', {
    value: { getRegistration: async () => ({ pushManager }) },
    configurable: true,
  })
  vi.stubGlobal('fetch', async (_: string, init: RequestInit) => {
    requests.push({ method: init.method, ...JSON.parse(String(init.body)) })
    return new Response(null, { status: 204 })
  })
  root = createRoot(document.createElement('div'))
})

afterEach(() => {
  act(() => root.unmount())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('asks as rest starts, and leaves it standing on a locked phone', async () => {
  await show(inSeconds(120))
  expect(requests).toMatchObject([{ method: 'POST', seconds: 120, endpoint: PHONE }])
  await setHidden(true)
  await wait(130)
  expect(methods()).not.toContain('DELETE')
})

it('cancels just before the end when Ledger is on screen', async () => {
  await show(inSeconds(120))
  await wait(116)
  expect(methods()).toEqual(['POST'])
  await wait(2)
  expect(methods()).toEqual(['POST', 'DELETE'])
  expect(requests[1]?.restId).toBe(requests[0]?.restId)
})

it('asks again when the phone is locked in the last seconds', async () => {
  await show(inSeconds(120))
  await wait(118)
  await setHidden(true)
  expect(requests.at(-1)).toMatchObject({ method: 'POST', seconds: 2 })
})

it('cancels when rest is skipped, and moves when it is extended', async () => {
  const end = inSeconds(120)
  await show(end)
  await show(end + 30_000)
  expect(methods().sort()).toEqual(['DELETE', 'POST', 'POST'])
  expect(requests.at(-1)?.seconds).toBe(150)
  await show(null)
  expect(requests.at(-1)).toMatchObject({ method: 'DELETE', restId: requests.at(-2)?.restId })
})

it('sends nothing from a phone that has not turned it on', async () => {
  subscribed = false
  await show(inSeconds(120))
  await setHidden(true)
  await show(null)
  expect(requests).toEqual([])
})
