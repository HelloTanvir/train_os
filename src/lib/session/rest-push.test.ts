import { generateVAPIDKeys, sendNotification, WebPushError } from 'web-push'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { restAlertSchema } from '@/lib/validation/rest-alert'
import { cancelRestPush, scheduleRestPush } from './rest-push'

const PHONE = 'https://web.push.apple.com/phone'
const FIRST = 'a3bb189e-8bf9-4c3a-9912-ace4e6543002'
const SECOND = '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed'

const keys = generateVAPIDKeys()
vi.mock(import('web-push'), async (original) => ({
  ...(await original()),
  sendNotification: vi.fn(),
}))
vi.mock('@/lib/env/server', () => ({
  serverEnv: () => ({ VAPID_PUBLIC_KEY: keys.publicKey, VAPID_PRIVATE_KEY: keys.privateKey }),
}))
vi.mock('@/lib/env/client', () => ({
  clientEnv: () => ({ NEXT_PUBLIC_SITE_URL: 'https://ledger.example' }),
}))

const send = vi.mocked(sendNotification)
const pass = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000)
const rest = (restId: string, seconds: number, endpoint = PHONE) => ({ restId, seconds, endpoint })

beforeEach(() => {
  vi.useFakeTimers()
  send.mockReset().mockResolvedValue({ statusCode: 201, body: '', headers: {} })
})
afterEach(() => vi.useRealTimers())

describe('a waiting rest', () => {
  it('notifies the phone that asked, once, when it ends', async () => {
    scheduleRestPush('ana', rest(FIRST, 120))
    await pass(119)
    expect(send).not.toHaveBeenCalled()
    await pass(200)
    expect(send).toHaveBeenCalledTimes(1)
    expect(send.mock.calls[0]?.[0].endpoint).toBe(PHONE)
    expect(send.mock.calls[0]?.[1]).toBeNull()
  })

  it('is replaced by the next one', async () => {
    scheduleRestPush('ana', rest(FIRST, 120))
    await pass(60)
    scheduleRestPush('ana', rest(SECOND, 120))
    await pass(119)
    expect(send).not.toHaveBeenCalled()
    await pass(1)
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('can be cancelled, but not by a late request about the one before it', async () => {
    scheduleRestPush('ana', rest(FIRST, 120))
    scheduleRestPush('ana', rest(SECOND, 120))
    cancelRestPush('ana', FIRST)
    await pass(120)
    expect(send).toHaveBeenCalledTimes(1)

    scheduleRestPush('ana', rest(SECOND, 120))
    cancelRestPush('ana', SECOND)
    await pass(120)
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('belongs to one user', async () => {
    scheduleRestPush('ana', rest(FIRST, 60))
    scheduleRestPush('ben', rest(SECOND, 60))
    cancelRestPush('ben', FIRST)
    await pass(60)
    expect(send).toHaveBeenCalledTimes(2)
  })

  it('survives a push service that refuses, without logging the address', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    send.mockRejectedValue(new WebPushError('Gone', 410, {}, '', PHONE))
    scheduleRestPush('ana', rest(FIRST, 1))
    await pass(1)
    expect(log).toHaveBeenCalledWith('Rest alert was not delivered: 410')
    log.mockRestore()
  })
})

describe('where the server may be asked to send', () => {
  const accepts = (endpoint: string) =>
    restAlertSchema.safeParse({ restId: FIRST, seconds: 90, endpoint }).success

  it.each([
    PHONE,
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://wns2-par02p.notify.windows.com/w/?token=abc',
  ])('allows %s', (endpoint) => expect(accepts(endpoint)).toBe(true))

  it.each([
    'http://fcm.googleapis.com/fcm/send/abc',
    'https://localhost/x',
    'https://169.254.169.254/latest/meta-data',
    'https://db:5432/',
    'https://web.push.apple.com.evil.example/x',
    'https://evil.example/web.push.apple.com',
    'https://web.push.apple.com@evil.example/x',
  ])('refuses %s', (endpoint) => expect(accepts(endpoint)).toBe(false))
})
