'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const CONTENT_TABS = [
  { href: '/admin', label: 'Overview', exact: true },
  { href: '/admin/exercises', label: 'Exercises', exact: false },
] as const

export function AdminNav({ canManageUsers }: { canManageUsers: boolean }) {
  const pathname = usePathname()

  const tabs = canManageUsers
    ? [...CONTENT_TABS, { href: '/admin/people', label: 'People', exact: false } as const]
    : CONTENT_TABS

  return (
    <nav className="mt-3 flex gap-4">
      {tabs.map((tab) => {
        const active = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href)
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={`border-b-2 pb-2 text-[11px] font-semibold tracking-[0.1em] uppercase ${
              active ? 'border-signal text-bone' : 'text-faint border-transparent'
            }`}
          >
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
