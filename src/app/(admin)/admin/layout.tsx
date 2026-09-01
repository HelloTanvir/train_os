import Link from 'next/link'
import { AdminNav } from '@/components/admin/admin-nav'
import { Toaster } from '@/components/ui/sonner'
import { requireContentAdmin } from '@/lib/auth/guards'
import { canManageUsers } from '@/lib/auth/permissions'

/**
 * The admin frame, gated at the layout.
 *
 * The gate is repeated in every action underneath it rather than trusted from here: a
 * server action is reachable by anyone who can construct the request, whether or not they
 * ever rendered the page that normally calls it.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireContentAdmin()

  return (
    <div className="bg-ink flex min-h-dvh justify-center">
      <div className="border-line flex min-h-dvh w-full max-w-[860px] flex-col sm:border-x">
        <header className="border-line bg-ink sticky top-0 z-10 border-b px-5 pt-4 pb-2.5">
          <div className="flex items-start justify-between gap-2.5">
            <div>
              <p className="text-dim text-[10px] font-semibold tracking-[0.16em] uppercase">
                Signed in as {admin.role === 'SUPER_ADMIN' ? 'owner' : 'admin'}
              </p>
              <h1 className="mt-0.5 text-2xl font-extrabold tracking-[-0.02em]">Admin</h1>
            </div>
            <Link href="/today" className="text-dim flex-none text-xs">
              ← Back to app
            </Link>
          </div>

          <AdminNav canManageUsers={canManageUsers(admin)} />
        </header>

        <main className="flex-1 px-5 pt-4 pb-10">{children}</main>
      </div>
      <Toaster position="top-center" />
    </div>
  )
}
