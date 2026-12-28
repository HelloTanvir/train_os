import { requireUser } from '@/lib/auth/guards'
import { getFullHistory } from '@/lib/db/history'
import { formatHevy } from '@/lib/history/hevy'

/** Every logged and imported set as a file. The browser says which clock the times are on. */
export async function GET(request: Request): Promise<Response> {
  const user = await requireUser()
  const timeZone = new URL(request.url).searchParams.get('timeZone') ?? 'UTC'
  if (!isTimeZone(timeZone)) return new Response(null, { status: 400 })

  const file = formatHevy(await getFullHistory(user.id), user.unitPreference, timeZone)
  return new Response(file, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="ledger-history.csv"',
      'Cache-Control': 'private, no-store',
    },
  })
}

function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: name })
    return true
  } catch {
    return false
  }
}
