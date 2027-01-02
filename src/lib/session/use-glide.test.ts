// @vitest-environment happy-dom
import { act, createElement, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const motion = vi.hoisted(() => ({ reduced: false }))
vi.mock('framer-motion', () => ({ useReducedMotion: () => motion.reduced }))

import { useGlide } from './use-glide'

const ROW = 50
const OPEN = 400

beforeAll(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
})

const played: { piece: Element; from: Keyframe; animation: { onfinish?: () => void } }[] = []

beforeEach(() => {
  played.length = 0
  motion.reduced = false
  // happy-dom lays nothing out, so each lift is as tall as its state says, one under the other.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const height = (lift: Element) => (lift.hasAttribute('data-open') ? OPEN : ROW)
    let top = 0
    for (let at = this.previousElementSibling; at; at = at.previousElementSibling) top += height(at)
    return new DOMRect(0, top, 300, height(this))
  })
  Element.prototype.animate = function (this: Element, keyframes) {
    const animation: { cancel: () => void; onfinish?: () => void } = { cancel: () => undefined }
    played.push({ piece: this, from: (keyframes as Keyframe[])[0] ?? {}, animation })
    return animation as unknown as Animation
  }
})

afterEach(() => vi.restoreAllMocks())

/** Two lifts, with the first one open. */
function openList() {
  let setOpen: (index: number | null) => void = () => undefined
  function List() {
    const [open, set] = useState<number | null>(0)
    setOpen = set
    return createElement(
      'div',
      { ...useGlide<HTMLDivElement>(), 'data-glide': true },
      [0, 1].map((index) =>
        createElement('button', {
          key: index,
          ...(index === open && { 'data-open': true }),
          onClick: () => set(index === open ? null : index),
        }),
      ),
    )
  }
  const page = document.body.appendChild(document.createElement('div'))
  act(() => createRoot(page).render(createElement(List)))
  const [first, second] = [...page.querySelectorAll('button')]
  if (!first || !second) throw new Error('The list did not render')
  return {
    page,
    first,
    second,
    tap: (lift: HTMLElement) => act(() => lift.click()),
    setOpen: (index: number | null) => act(() => setOpen(index)),
  }
}

describe('useGlide', () => {
  it('slides what is below a closing lift up from where it was', () => {
    const { first, second, tap } = openList()
    tap(first)

    const moved = played.find(({ piece }) => piece === second)
    expect(moved?.from).toMatchObject({ transform: `translateY(${OPEN - ROW}px)` })
  })

  it('folds away a copy that cannot be reached, then removes it', () => {
    const { page, first, tap } = openList()
    tap(first)

    const copy = page.querySelector('[inert]')
    expect(copy?.getAttribute('aria-hidden')).toBe('true')
    expect(page.querySelector('[data-open]')).toBeNull()

    played.find(({ piece }) => piece === copy)?.animation.onfinish?.()
    expect(page.querySelector('[inert]')).toBeNull()
  })

  it('uncovers an opening lift from the height it had', () => {
    const { second, tap } = openList()
    tap(second)

    const opened = played.find(({ piece }) => piece === second)
    expect(opened?.from).toMatchObject({ clipPath: `inset(0 0 ${OPEN - ROW}px 0)` })
  })

  it('leaves no copy behind when tapped again at once', () => {
    const { page, first, tap } = openList()
    tap(first)
    tap(first)
    expect(page.querySelector('[inert]')).toBeNull()
  })

  it('moves nothing for a change nobody tapped for', () => {
    const { setOpen } = openList()
    setOpen(1)
    expect(played).toEqual([])
  })

  it('moves nothing with reduced motion', () => {
    motion.reduced = true
    const { page, first, tap } = openList()
    tap(first)
    expect(played).toEqual([])
    expect(page.querySelector('[inert]')).toBeNull()
  })
})
