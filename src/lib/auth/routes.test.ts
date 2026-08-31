import { describe, expect, it } from 'vitest'
import { routeKind } from './routes'

describe('routeKind', () => {
  it.each(['/sign-in', '/sign-up', '/sign-in/reset'])('treats %s as an auth route', (path) => {
    expect(routeKind(path)).toBe('auth')
  })

  it('treats the oauth callback as public — there is no session yet mid-handshake', () => {
    expect(routeKind('/callback')).toBe('public')
  })

  it.each(['/', '/today', '/program', '/session/abc', '/admin', '/admin/people'])(
    'defaults %s to protected',
    (path) => {
      expect(routeKind(path)).toBe('protected')
    },
  )

  it('does not treat a path that merely starts with the same letters as an auth route', () => {
    expect(routeKind('/sign-invoice')).toBe('protected')
  })
})
