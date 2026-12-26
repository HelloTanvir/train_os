import { createServerClient } from '@supabase/ssr'
import { type NextRequest, NextResponse } from 'next/server'
import { routeKind } from '@/lib/auth/routes'
import { supabaseFetch } from '@/lib/auth/supabase-fetch'
import { findUserStatus } from '@/lib/db/users'
import { clientEnv } from '@/lib/env/client'

/**
 * Next 16 renamed the middleware file convention to `proxy`, which always runs on the
 * Node.js runtime and takes no route segment config — so the paths to skip are filtered
 * here rather than declared in a matcher.
 *
 * Running on Node is what makes §6's requirement — a blocked account turned away before
 * the app renders — actually achievable. Knowing an account is blocked means reading it: a
 * claim baked into the JWT would keep working for the life of an already-issued access
 * token, so a block would not bite until the user's next refresh. One primary-key lookup,
 * only on protected paths, buys an immediate block.
 */

/**
 * Static output and image requests never need a session, and there are a lot of them. A browser
 * refuses a service worker that arrives by way of a redirect, so that is skipped too.
 */
const SKIP =
  /^\/(?:_next\/|(?:favicon\.ico|sw\.js)$)|\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$/
export async function proxy(request: NextRequest) {
  if (SKIP.test(request.nextUrl.pathname)) return NextResponse.next()

  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    clientEnv().NEXT_PUBLIC_SUPABASE_URL,
    clientEnv().NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: { fetch: supabaseFetch },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value)
          response = NextResponse.next({ request })
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options)
          }
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value)
        },
      },
    },
  )

  // getUser, not getSession: this is what revalidates the token against the auth server.
  // It also performs the refresh whose rotated cookies setAll writes onto the response.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const kind = routeKind(request.nextUrl.pathname)

  if (!user) {
    if (kind === 'protected') return redirectPreservingCookies(request, response, '/sign-in')
    return response
  }

  if (kind === 'auth') {
    return redirectPreservingCookies(request, response, '/today')
  }

  if (kind === 'protected' && (await findUserStatus(user.id)) === 'BLOCKED') {
    await supabase.auth.signOut()
    return redirectPreservingCookies(request, response, '/sign-in?reason=blocked')
  }

  return response
}

/**
 * A redirect is a fresh response, so the rotated auth cookies the Supabase client just
 * wrote have to be carried across. Dropping them logs the user out on the next request.
 */
function redirectPreservingCookies(
  request: NextRequest,
  carrying: NextResponse,
  destination: string,
): NextResponse {
  const redirect = NextResponse.redirect(new URL(destination, request.nextUrl.origin))
  for (const cookie of carrying.cookies.getAll()) redirect.cookies.set(cookie)
  return redirect
}
