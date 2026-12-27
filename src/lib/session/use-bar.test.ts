// @vitest-environment happy-dom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Unit } from '@/lib/validation/domain'

beforeAll(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
})

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

/** A freshly opened page: the module's memory is empty, and only storage carries over. */
async function openPage(unit: Unit = 'KG', exerciseId = 'ez-curl') {
  vi.resetModules()
  const { useBar } = await import('./use-bar')
  let current: ReturnType<typeof useBar> | undefined
  function Probe() {
    current = useBar(exerciseId, unit)
    return null
  }
  const root = createRoot(document.createElement('div'))
  act(() => root.render(createElement(Probe)))
  return {
    bar: () => current?.[0],
    choose: (bar: number) => act(() => current?.[1](bar)),
  }
}

describe('useBar', () => {
  it('starts on the standard bar', async () => {
    expect((await openPage('KG')).bar()).toBe(20)
    expect((await openPage('LB')).bar()).toBe(45)
  })

  it('remembers a choice for that lift and unit only', async () => {
    ;(await openPage()).choose(10)

    expect((await openPage()).bar()).toBe(10)
    expect((await openPage('KG', 'bench')).bar()).toBe(20)
    expect((await openPage('LB')).bar()).toBe(45)
  })

  it('ignores a stored value that is not a bar', async () => {
    localStorage.setItem('ledger:bar:KG:ez-curl', 'heavy')
    expect((await openPage()).bar()).toBe(20)
  })

  it('still takes a choice when the browser refuses storage', async () => {
    const refuse = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)

    const page = await openPage()
    page.choose(15)
    expect(page.bar()).toBe(15)
  })
})
