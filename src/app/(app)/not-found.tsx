import Link from 'next/link'
import { Button } from '@/components/ledger/button'
import { Card, CardLabel } from '@/components/ledger/card'

export default function NotFound() {
  return (
    <div className="pt-6">
      <Card>
        <CardLabel>Not here</CardLabel>
        <p className="text-dim mt-1.5 mb-3.5 text-[12.5px] leading-[1.55]">
          That page does not exist, or it is not yours to see.
        </p>
        <Link href="/today">
          <Button>Back to today</Button>
        </Link>
      </Card>
    </div>
  )
}
