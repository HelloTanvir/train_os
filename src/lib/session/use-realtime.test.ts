// @vitest-environment happy-dom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, it, vi } from 'vitest'
import { useRealtimeRows } from './use-realtime'

const calls: string[] = []
let tokenArrives = () => {}

vi.mock('@/lib/auth/supabase-browser', () => {
  const channel = { on: () => channel, subscribe: () => (calls.push('subscribe'), channel) }
  const client = {
    realtime: { setAuth: () => new Promise<void>((resolve) => (tokenArrives = resolve)) },
    channel: () => channel,
    removeChannel: () => calls.push('remove'),
  }
  return { supabaseBrowser: () => client }
})

const onChange = () => {}

function Probe() {
  useRealtimeRows({ table: 'SetLog', filter: 'sessionId=eq.1', onChange })
  return null
}

function mount() {
  const root = createRoot(document.createElement('div'))
  act(() => root.render(createElement(Probe)))
  return () => act(() => root.unmount())
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  calls.length = 0
})

it('joins only once the token is in place, and leaves on unmount', async () => {
  const unmount = mount()
  expect(calls).toEqual([])

  await act(async () => tokenArrives())
  expect(calls).toEqual(['subscribe'])

  unmount()
  expect(calls).toEqual(['subscribe', 'remove'])
})

it('never joins if the screen closed while the token was loading', async () => {
  const unmount = mount()
  unmount()

  await act(async () => tokenArrives())
  expect(calls).toEqual([])
})
