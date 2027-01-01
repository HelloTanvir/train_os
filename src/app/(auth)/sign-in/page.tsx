import type { Metadata } from 'next'
import { AuthScreen } from '@/components/auth/auth-screen'
import { GuestScreen } from '@/components/auth/guest-screen'
import { isGuestDemo } from '@/lib/demo/guest'

export const metadata: Metadata = { title: 'Sign in · Ledger' }

const NOTICES: Record<string, string> = {
  blocked: 'This account has been blocked. Your training history is intact — contact the owner.',
  callback: 'That sign-in link did not work. Try again.',
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>
}) {
  const { reason } = await searchParams
  const notice = reason ? NOTICES[reason] : undefined
  return isGuestDemo() ? (
    <GuestScreen notice={notice} />
  ) : (
    <AuthScreen mode="sign-in" notice={notice} />
  )
}
