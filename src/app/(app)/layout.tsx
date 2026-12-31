import { SendWaiting } from '@/components/app/send-waiting'
import { AppNav } from '@/components/app/app-nav'
import { Toaster } from '@/components/ui/sonner'
import { requireUser } from '@/lib/auth/guards'
import { touchLastSeen } from '@/lib/auth/session'

/**
 * The signed-in frame. The proxy already turns unauthenticated requests around; this guard
 * is what actually holds, because it is the one every render passes through.
 *
 * Narrow by design — this is a phone app used one-handed between sets, and a wide column
 * of set logs would be worse on a desktop, not better.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()
  await touchLastSeen(user.id)

  return (
    <div className="bg-ink flex min-h-dvh justify-center">
      <div className="border-line flex h-dvh w-full max-w-[460px] flex-col sm:border-x">
        <a
          href="#main"
          className="bg-signal text-signal-ink sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:px-3 focus:py-2 focus:text-[12px] focus:font-bold"
        >
          Skip to content
        </a>
        {/* The scroll padding is the sticky header's height. Opening a screen scrolls its first
            part to the top, which without it is underneath the header. */}
        <main
          id="main"
          className="flex-1 scroll-pt-24 overflow-y-auto overscroll-contain px-5 pb-8"
        >
          {children}
        </main>
        <AppNav />
      </div>
      <SendWaiting userId={user.id} />
      <Toaster position="top-center" />
    </div>
  )
}
