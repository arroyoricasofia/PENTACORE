import { z } from 'zod'

export const UpdateEmployeeRequestSchema = z.object({
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    email: z.email().optional(),
})

export type UpdateEmployeeRequest = z.infer<typeof UpdateEmployeeRequestSchema>
