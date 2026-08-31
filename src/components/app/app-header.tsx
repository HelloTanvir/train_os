import type * as React from 'react'

interface AppHeaderProps {
  /** The small line of context above the title: block, week, RIR target. */
  eyebrow: string
  title: string
  /** Page-specific control, such as the program page's Change button. */
  action?: React.ReactNode
}

export function AppHeader({ eyebrow, title, action }: AppHeaderProps) {
  return (
    <header className="border-line bg-ink sticky top-0 z-10 -mx-5 flex items-start justify-between gap-2.5 border-b px-5 pt-4 pb-2.5">
      <div>
        <p className="text-dim text-[10px] font-semibold tracking-[0.16em] uppercase">{eyebrow}</p>
        <h1 className="mt-0.5 text-2xl font-extrabold tracking-[-0.02em]">{title}</h1>
      </div>
      {action ? <div className="flex flex-none items-center gap-2">{action}</div> : null}
    </header>
  )
}
