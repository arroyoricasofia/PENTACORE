import { z } from 'zod'

export const LoginRequestSchema = z.object({
    email: z.email(),
    password: z.string(),
    rememberMe: z.coerce.boolean().optional().default(false),
})

export type LoginRequest = z.infer<typeof LoginRequestSchema>