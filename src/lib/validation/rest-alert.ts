import { z } from 'zod'

/**
 * The browser makers' own push services. The server sends a request to whatever address arrives
 * here, so any other host would let a user aim it at the machine's private network.
 */
const PUSH_HOSTS =
  /^(?:fcm\.googleapis\.com|jmt17\.google\.com|[\w.-]+\.push\.apple\.com|[\w.-]+\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com)$/

export const restAlertSchema = z.object({
  restId: z.uuid(),
  /** Seconds from now rather than a time of day, since a phone's clock can be wrong. */
  seconds: z.number().min(0).max(3600),
  endpoint: z.url({ protocol: /^https$/, hostname: PUSH_HOSTS }).max(2000),
})

export const cancelRestAlertSchema = restAlertSchema.pick({ restId: true })
