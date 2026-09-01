import { CardSkeleton, LoadingAnnouncement, Skeleton } from '@/components/ledger/skeleton'

export default function Loading() {
  return (
    <div className="pt-4">
      <LoadingAnnouncement label="Loading" />
      <Skeleton className="mb-1.5 h-3 w-32" />
      <Skeleton className="mb-4 h-7 w-48" />
      <CardSkeleton lines={4} />
      <CardSkeleton lines={6} />
    </div>
  )
}
