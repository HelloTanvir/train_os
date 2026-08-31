/**
 * Which paths need a session. Pure, so the policy is testable without spinning up a
 * request — getting this wrong either locks people out of the sign-in page or leaves the
 * training log open to anyone.
 */
export type RouteKind = 'auth' | 'public' | 'protected'

/** Reached while signed out, on purpose. */
const AUTH_PREFIXES = ['/sign-in', '/sign-up'] as const

/** Reached by anyone, signed in or not. `/callback` is mid-handshake and has no session yet. */
const PUBLIC_PREFIXES = ['/callback'] as const

function matches(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

export function routeKind(pathname: string): RouteKind {
  if (matches(pathname, AUTH_PREFIXES)) return 'auth'
  if (matches(pathname, PUBLIC_PREFIXES)) return 'public'
  return 'protected'
}
