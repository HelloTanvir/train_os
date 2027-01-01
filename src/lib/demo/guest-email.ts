/** `.invalid` is reserved, so an address made here can never belong to anyone. */
export const GUEST_EMAIL_DOMAIN = '@guest.invalid'

export function isGuestEmail(email: string): boolean {
  return email.endsWith(GUEST_EMAIL_DOMAIN)
}
