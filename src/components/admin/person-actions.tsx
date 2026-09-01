'use client'

import { useActionState, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ledger/button'
import { FieldLabel, TextInput } from '@/components/ledger/field'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  deleteUserAction,
  setBlockedAction,
  setRoleAction,
  type AdminResult,
} from '@/lib/admin/actions'
import type { Role, UserStatus } from '@/lib/validation/domain'

const INITIAL: AdminResult = { error: null }
const PILL = 'bg-raise flex-none rounded-md border px-2.5 py-1.5 text-[10.5px] disabled:opacity-50'

/**
 * The moderation controls for one person.
 *
 * The owner row renders as protected and offers nothing, but that is presentation only —
 * §6 requires the guarantee at the query layer, so every one of these actions is refused
 * server-side for the owner regardless of what the panel shows.
 */
export function PersonActions({
  userId,
  email,
  role,
  status,
  isOwner,
}: {
  userId: string
  email: string
  role: Role
  status: UserStatus
  isOwner: boolean
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [confirming, setConfirming] = useState(false)
  const [announcement, setAnnounce] = useState('')

  if (isOwner) {
    return (
      <span className="border-ok text-ok flex-none rounded-md border px-2.5 py-1.5 text-[10.5px]">
        protected
      </span>
    )
  }

  const run = (work: () => Promise<AdminResult>) =>
    startTransition(async () => {
      const result = await work()
      setError(result.error)
      setAnnounce(result.error ?? 'Done.')
      if (!result.error) router.refresh()
    })

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {error && (
        <span className="text-warn w-full text-right text-[10px] leading-tight" role="status">
          {error}
        </span>
      )}

      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => setBlockedAction(userId, status === 'ACTIVE'))}
        className={`${PILL} ${status === 'ACTIVE' ? 'border-ok text-ok' : 'border-warn text-warn'}`}
      >
        {status === 'ACTIVE' ? 'active' : 'blocked'}
      </button>

      <RoleForm userId={userId} role={role} />

      <button
        type="button"
        disabled={pending}
        onClick={() => setConfirming(true)}
        className={`${PILL} border-warn text-warn`}
      >
        delete
      </button>

      {/* The row unmounts on success, taking the sheet with it, so the outcome is announced
          from here — a screen-reader user otherwise heard nothing at all and found focus at
          the top of the document. */}
      <p aria-live="polite" role="status" className="sr-only">
        {announcement}
      </p>

      <DeleteSheet open={confirming} onOpenChange={setConfirming} userId={userId} email={email} />
    </div>
  )
}

function RoleForm({ userId, role }: { userId: string; role: Role }) {
  const [state, formAction, pending] = useActionState(setRoleAction, INITIAL)
  const next = role === 'ADMIN' ? 'USER' : 'ADMIN'

  return (
    <form action={formAction} className="flex-none">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="role" value={next} />
      <button type="submit" disabled={pending} className={`${PILL} border-line text-dim`}>
        make {next.toLowerCase()}
      </button>
      {state.error && (
        <span className="text-warn mt-1 block text-right text-[10px]" role="status">
          {state.error}
        </span>
      )}
    </form>
  )
}

/**
 * The typed confirmation.
 *
 * It asks for the account's own email rather than a generic word, because what is being
 * destroyed is one specific person's entire history and the typing should be about them
 * rather than about getting past a dialog. On success the row disappears with the
 * revalidation and takes this sheet with it.
 */
function DeleteSheet({
  open,
  onOpenChange,
  userId,
  email,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string
  email: string
}) {
  const [state, formAction, pending] = useActionState(deleteUserAction, INITIAL)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="bg-ink border-line rounded-t-2xl">
        <SheetHeader>
          <SheetTitle className="text-lg font-extrabold">Delete {email}?</SheetTitle>
          <SheetDescription className="text-dim text-xs leading-[1.55]">
            This removes the account, every program it ever had, every session it logged and every
            set inside them. Its sign-in is removed too, so it cannot come back. There is no undo.
          </SheetDescription>
        </SheetHeader>

        <form action={formAction} className="px-4 pb-8">
          <input type="hidden" name="userId" value={userId} />

          <FieldLabel htmlFor="confirmation">Type {email} to confirm</FieldLabel>
          <TextInput id="confirmation" name="confirmation" autoComplete="off" required />

          <p className="text-warn my-2 min-h-[16px] text-[11.5px]" role="status" aria-live="polite">
            {state.error}
          </p>

          <Button variant="ghost" className="mb-2" onClick={() => onOpenChange(false)}>
            Keep the account
          </Button>
          <Button type="submit" variant="danger" disabled={pending}>
            {pending ? 'Deleting' : 'Delete permanently'}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  )
}
