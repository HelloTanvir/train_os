'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const TABS = [
  { href: '/today', label: 'Today' },
  { href: '/program', label: 'Program' },
  { href: '/insights', label: 'Insights' },
  { href: '/library', label: 'Library' },
] as const

/** A live session is still the Today tab as far as the nav is concerned. */
const ALIASES: Record<string, string> = { '/session': '/today' }

function activeHref(pathname: string): string {
  for (const [prefix, href] of Object.entries(ALIASES)) {
    if (pathname.startsWith(prefix)) return href
  }
  return TABS.find((tab) => pathname.startsWith(tab.href))?.href ?? ''
}

export function AppNav() {
  const active = activeHref(usePathname())

  return (
    <nav
      aria-label="Sections"
      className="border-line bg-ink grid flex-none grid-cols-4 border-t pb-[env(safe-area-inset-bottom)]"
    >
      {TABS.map((tab) => {
        const current = tab.href === active
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={current ? 'page' : undefined}
            className={`-mt-px border-t-2 py-3.5 text-center text-[10px] font-semibold tracking-[0.1em] uppercase ${
              current ? 'border-signal text-bone' : 'text-faint border-transparent'
            }`}
          >
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
