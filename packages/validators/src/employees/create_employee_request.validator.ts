import { z } from 'zod'

export const CreateEmployeeRequestSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  role: z.coerce.number(),
  email: z
    .string()
    .email()
    .endsWith('@gmail.com', { message: 'Only @gmail.com emails are accepted' }),
})

export type CreateEmployeeRequest = z.infer<typeof CreateEmployeeRequestSchema>
