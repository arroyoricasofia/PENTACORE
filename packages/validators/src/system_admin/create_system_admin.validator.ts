import { z } from 'zod'

export const CreateSystemAdminRequestSchema = z.object({
        firstName: z.string(),
        lastName: z.string(),
        email: z.email(),
    })

export type CreateSystemAdminRequest = z.infer<typeof CreateSystemAdminRequestSchema>