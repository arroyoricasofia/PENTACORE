import { z } from 'zod'

export const twoFactorChallengeSchema = z
    .object({
        code: z
            .string()
            .trim()
            .length(6)
            .regex(/^\d+$/)
            .optional(),
        recoveryCode: z
            .string()
            .trim()
            .regex(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i)
            .optional(),
    })
    .refine((data) => data.code || data.recoveryCode, {
        message: 'A TOTP code or recovery code is required.',
        path: ['code'],
    })

export type TwoFactorChallengeInput = z.infer<typeof twoFactorChallengeSchema>