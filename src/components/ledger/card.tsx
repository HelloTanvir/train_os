import type * as React from 'react'
import { cn } from '@/lib/utils'

export function Card({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn('bg-surface border-line mb-3 rounded-[10px] border p-4', className)}
      {...props}
    />
  )
}

/** The small uppercase caption that titles almost every card in the prototype. */
export function CardLabel({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn('text-dim text-[9.5px] font-semibold tracking-[0.14em] uppercase', className)}
      {...props}
    />
  )
}
