import { requireUser } from '@/lib/auth/guards'
import { cancelRestPush, restPushKey, scheduleRestPush } from '@/lib/session/rest-push'
import { cancelRestAlertSchema, restAlertSchema } from '@/lib/validation/rest-alert'

/**
 * A route rather than a server action. The request has to outlive a phone locked right after the
 * tick, which needs `keepalive`, and actions run one at a time behind the sets being saved.
 */
export async function POST(request: Request): Promise<Response> {
  const user = await requireUser()
  const parsed = restAlertSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return new Response(null, { status: 400 })
  if (!restPushKey()) return new Response(null, { status: 503 })

  scheduleRestPush(user.id, parsed.data)
  return new Response(null, { status: 204 })
}

export async function DELETE(request: Request): Promise<Response> {
  const user = await requireUser()
  const parsed = cancelRestAlertSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return new Response(null, { status: 400 })

  cancelRestPush(user.id, parsed.data.restId)
  return new Response(null, { status: 204 })
}
