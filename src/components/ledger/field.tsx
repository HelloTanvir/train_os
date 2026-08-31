import type * as React from 'react'
import { cn } from '@/lib/utils'

export function FieldLabel({ className, ...props }: React.ComponentProps<'label'>) {
  return (
    <label
      className={cn(
        'text-dim mb-1.5 block text-[9.5px] font-semibold tracking-[0.14em] uppercase',
        className,
      )}
      {...props}
    />
  )
}

export function TextInput({ className, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'bg-raise border-line text-bone placeholder:text-faint w-full rounded-lg border px-3 py-3.5 text-[15px]',
        className,
      )}
      {...props}
    />
  )
}

/** Label plus input, wired together. Every input in the app is labelled; none are placeholders-as-labels. */
export function Field({
  label,
  id,
  className,
  ...props
}: React.ComponentProps<'input'> & { label: string; id: string }) {
  return (
    <div className={cn('mb-2.5', className)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <TextInput id={id} {...props} />
    </div>
  )
}
