import { z } from 'zod'

export const RegisterRequestSchema = z.object({
    firstName: z.string(),
    lastName: z.string(),
    email: z.email(),
    password: z.string(),
    rememberMe: z.coerce.boolean().optional().default(false),
})

export type RegisterRequest = z.infer<typeof RegisterRequestSchema>