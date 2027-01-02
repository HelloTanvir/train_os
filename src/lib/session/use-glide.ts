'use client'

import { useLayoutEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

const TIMING: KeyframeAnimationOptions = { duration: 300, easing: 'cubic-bezier(0.2, 0, 0, 1)' }

/** The direct children of these move as one piece each. */
const PIECES = '[data-glide] > *, [data-series] > *'

/** What a tap is about to change, as it looks on screen. */
interface Before {
  rects: Map<Element, DOMRect>
  /** A copy of the open lift, to fold away if the tap closes it. */
  open: { card: Element; copy: HTMLElement } | null
}

/**
 * Glides a list from how it was to how a tap leaves it.
 *
 * The page takes its final layout at once, and every piece is then drawn sliding there from where it
 * was. So the scroll position is right from the first frame, the next set can be logged before
 * anything has settled, and only transforms, clips and fades are animated, which a phone can do
 * without laying the page out again. Animating heights would do none of that.
 *
 * Give `ref` to the list and `onClickCapture` to the same element. Scroll in a layout effect declared
 * before this hook, and the scroll becomes part of the movement.
 */
export function useGlide<List extends HTMLElement>() {
  const ref = useRef<List>(null)
  const before = useRef<Before | null>(null)
  const stop = useRef<(() => void)[]>([])
  const reduceMotion = useReducedMotion()

  const onClickCapture = () => {
    const list = ref.current
    if (!list || reduceMotion) return

    // Measured mid-glide if need be, so a quick second tap carries on from what is on screen.
    const rects = new Map(
      [...list.querySelectorAll(PIECES)].map((piece) => [piece, piece.getBoundingClientRect()]),
    )
    stop.current.forEach((end) => end())
    stop.current = []
    const card = list.querySelector('[data-open]')
    before.current = {
      rects,
      open: card && { card, copy: card.cloneNode(true) as HTMLElement },
    }
    // A tap that changed nothing must not move the list at some later update.
    requestAnimationFrame(() => (before.current = null))
  }

  useLayoutEffect(() => {
    const from = before.current
    if (!from || !ref.current) return
    before.current = null

    const play = (piece: Element, keyframes: Keyframe[]) => {
      const animation = piece.animate(keyframes, TIMING)
      stop.current.push(() => animation.cancel())
      return animation
    }

    // Measured together, before anything moves.
    const pieces = [...ref.current.querySelectorAll(PIECES)].map((piece) => {
      const was = from.rects.get(piece)
      const now = piece.getBoundingClientRect()
      return { piece, was, now, shift: was ? was.top - now.top : 0 }
    })
    const shifts = new Map(pieces.map(({ piece, was, shift }) => [piece, was ? shift : null]))

    for (const { piece, was, now, shift } of pieces) {
      const parentShift = piece.parentElement ? shifts.get(piece.parentElement) : undefined
      // Inside something new, which fades in as a whole.
      if (parentShift === null) continue
      if (!was) {
        play(piece, [{ opacity: 0 }, { opacity: 1 }])
        continue
      }
      const moved = shift - (parentShift ?? 0)
      const grown = now.height - was.height
      if (Math.abs(moved) < 1 && grown < 1) continue
      play(piece, [
        {
          transform: `translateY(${moved}px)`,
          ...(grown >= 1 && { clipPath: `inset(0 0 ${grown}px 0)` }),
        },
        { transform: 'none', ...(grown >= 1 && { clipPath: 'inset(0)' }) },
      ])
    }

    const closed = from.open
    if (!closed?.card.isConnected || closed.card.hasAttribute('data-open')) return
    const was = from.rects.get(closed.card)
    if (!was) return
    const { card, copy } = closed
    copy.setAttribute('inert', '')
    copy.setAttribute('aria-hidden', 'true')
    copy.removeAttribute('data-open')
    Object.assign(copy.style, { position: 'absolute', inset: '-1px -1px auto', margin: '0' })
    card.append(copy)
    stop.current.push(() => copy.remove())
    // Below the lift's name only, which is on screen already.
    const row = card.getBoundingClientRect().height
    play(copy, [
      { opacity: 1, clipPath: `inset(${row}px 0 0)` },
      { opacity: 0, clipPath: `inset(${row}px 0 ${was.height - row}px)` },
    ]).onfinish = () => copy.remove()
  })

  return { ref, onClickCapture }
}
