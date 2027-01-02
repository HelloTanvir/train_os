'use client'

import { motion, useReducedMotion } from 'framer-motion'
import type * as React from 'react'

/**
 * The completion pulse on a set's tick.
 *
 * The one piece of decoration in the app that is not decoration: logging a set is the
 * interaction the user performs hundreds of times a week, and a brief confirmation is how
 * they know it registered without looking up from the bar.
 *
 * Under prefers-reduced-motion the scale is dropped entirely rather than shortened — the
 * colour change alone already carries the message, and a fast pulse is still a pulse.
 */
export function TickFeedback({ done, children }: { done: boolean; children: React.ReactNode }) {
  const reduceMotion = useReducedMotion()

  if (reduceMotion) return <>{children}</>

  return (
    <motion.span
      className="inline-block"
      animate={done ? { scale: [1, 1.18, 1] } : { scale: 1 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
    >
      {children}
    </motion.span>
  )
}
