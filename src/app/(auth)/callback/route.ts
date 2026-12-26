import { type NextRequest, NextResponse } from 'next/server'
import { createSupabaseWriterClient } from '@/lib/auth/supabase-server'
import { provisionUser } from '@/lib/db/users'
import { clientEnv } from '@/lib/env/client'
import { serverEnv } from '@/lib/env/server'

/**
 * Where Google sends the user back to. Exchanges the one-time code for a session, makes
 * sure the application row exists, and turns a blocked account away before it ever sees
 * the app.
 *
 * Redirects use the configured site address. Behind a reverse proxy the request's own origin is
 * the address the server listens on, such as localhost:3000, which the browser cannot open.
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')
  const origin = clientEnv().NEXT_PUBLIC_SITE_URL

  if (!code) {
    return NextResponse.redirect(new URL('/sign-in?reason=callback', origin))
  }

  const supabase = await createSupabaseWriterClient()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)

  if (error || !data.user?.email) {
    return NextResponse.redirect(new URL('/sign-in?reason=callback', origin))
  }

  const metadata = data.user.user_metadata ?? {}
  const fullName = typeof metadata['full_name'] === 'string' ? metadata['full_name'] : undefined

  const user = await provisionUser(
    { id: data.user.id, email: data.user.email, displayName: fullName },
    serverEnv().SUPER_ADMIN_EMAIL,
  )

  if (user.status === 'BLOCKED') {
    await supabase.auth.signOut()
    return NextResponse.redirect(new URL('/sign-in?reason=blocked', origin))
  }

  return NextResponse.redirect(new URL('/today', origin))
}
