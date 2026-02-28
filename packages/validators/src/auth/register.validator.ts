import { z } from 'zod'

export const RegisterRequestSchema = z.object({
    firstName: z.string(),
    lastName: z.string(),
    email: z.email(),
    password: z.string(),
})

export type RegisterRequest = z.infer<typeof RegisterRequestSchema>