import { z } from 'zod'

export const recoveryCodeSchema = z.object({
    recoveryCode: z
        .string()
        .trim()
        .regex(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i, 'Invalid recovery code format'),
})
