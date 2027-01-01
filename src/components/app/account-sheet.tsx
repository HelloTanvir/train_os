'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { signOutAction } from '@/lib/auth/actions'
import { isGuestEmail } from '@/lib/demo/guest-email'
import type { Role, Unit } from '@/lib/validation/domain'

interface AccountSheetProps {
  email: string
  displayName: string
  role: Role
  unitPreference: Unit
}

const ROW =
  'border-line flex w-full items-center justify-between border-b py-3.5 text-left text-sm last:border-b-0'
const ROW_META = 'text-faint text-[10px] tracking-[0.08em] uppercase'

export function AccountSheet({ email, displayName, role, unitPreference }: AccountSheetProps) {
  const [open, setOpen] = useState(false)
  const canAdminister = role === 'ADMIN' || role === 'SUPER_ADMIN'

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label="Account"
        className="bg-raise border-line text-signal size-8 flex-none rounded-full border font-mono text-xs font-bold"
      >
        {displayName.slice(0, 1).toUpperCase()}
      </SheetTrigger>

      <SheetContent side="bottom" className="bg-ink border-line rounded-t-2xl">
        <SheetHeader>
          <SheetTitle className="text-lg font-extrabold">Account</SheetTitle>
          <SheetDescription className="text-dim text-xs">
            {isGuestEmail(email)
              ? 'Demo account · deleted after a day, and signing out leaves it for good'
              : `${email} · ${role === 'SUPER_ADMIN' ? 'owner' : role.toLowerCase()}`}
          </SheetDescription>
        </SheetHeader>

        <div className="px-4 pb-8">
          {canAdminister && (
            <Link href="/admin" className={ROW} onClick={() => setOpen(false)}>
              <span>Admin panel</span>
              <span className={ROW_META}>manage</span>
            </Link>
          )}

          <Link href="/library" className={ROW} onClick={() => setOpen(false)}>
            <span>Exercise library</span>
          </Link>

          <Link href="/settings" className={ROW} onClick={() => setOpen(false)}>
            <span>Settings</span>
            <span className={ROW_META}>{unitPreference.toLowerCase()}</span>
          </Link>

          <form action={signOutAction}>
            <button type="submit" className={ROW}>
              <span className="text-warn">Sign out</span>
            </button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  )
}
