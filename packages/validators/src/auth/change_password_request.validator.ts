import { z } from 'zod'

export const ChangePasswordRequestSchema = z.object({
    password: z.string(),
    newPassword: z.string(),
    confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
});

export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequestSchema>