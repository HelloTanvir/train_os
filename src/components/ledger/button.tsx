import { cva, type VariantProps } from 'class-variance-authority'
import type * as React from 'react'
import { cn } from '@/lib/utils'

export const button = cva(
  'inline-flex w-full items-center justify-center gap-2 rounded-lg font-sans transition-colors disabled:pointer-events-none disabled:opacity-40',
  {
    variants: {
      variant: {
        primary:
          'bg-signal text-signal-ink text-[13px] font-extrabold tracking-[0.09em] uppercase hover:bg-signal/90',
        ghost:
          'border-line text-bone hover:bg-raise border text-[13px] font-semibold tracking-[0.09em] uppercase',
        danger:
          'border-warn text-warn hover:bg-warn/10 border text-[13px] font-extrabold tracking-[0.09em] uppercase',
        quiet:
          'border-line text-dim hover:text-bone rounded-md border text-[10.5px] font-semibold normal-case',
      },
      size: {
        default: 'px-4 py-3.5',
        sm: 'px-3 py-2.5 text-[11px]',
        chip: 'px-2.5 py-1.5',
      },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
)

export type ButtonProps = React.ComponentProps<'button'> & VariantProps<typeof button>

/**
 * The prototype's button, not shadcn's. shadcn's Button carries no behaviour a native
 * button lacks — only class strings, all of which this design overrides — so the four
 * purely cosmetic primitives were removed rather than fought with. The ones kept in
 * components/ui are the ones that carry real machinery: sheet, toggle group, switch.
 */
export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(button({ variant, size }), className)} {...props} />
}
