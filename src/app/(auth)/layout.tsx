import { ForgetOfflineCopies } from '@/components/app/offline-copy'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-ink min-h-dvh">
      <ForgetOfflineCopies />
      {children}
    </div>
  )
}
