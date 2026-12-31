import { z } from 'zod'

/**
 * Copy is deliberately the prototype's: these strings are what the user reads when they get
 * it wrong, and they were written to sound like a person rather than a validator.
 */
export const credentialsSchema = z.object({
  email: z.email("That doesn't look like an email address."),
  password: z.string().min(8, 'Password needs at least 8 characters.'),
})

export const signUpSchema = credentialsSchema.extend({
  displayName: z
    .string()
    .trim()
    .min(1, 'We need a name to put on your profile.')
    .max(80, 'That name is too long.'),
})

export const passwordChangeSchema = z.object({
  current: z.string().min(1, 'Type the password you use now.'),
  next: credentialsSchema.shape.password,
})

export type Credentials = z.infer<typeof credentialsSchema>
export type SignUpInput = z.infer<typeof signUpSchema>

/** What a form action hands back to the client. Success never returns — it redirects. */
export interface AuthFormState {
  error: string | null
}

export const NO_AUTH_ERROR: AuthFormState = { error: null }

/** Turns a Zod failure into the single line the auth screen has room for. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Check the details and try again.'
}
