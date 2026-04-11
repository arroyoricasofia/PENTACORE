import { z } from 'zod'

export const RegisterRequestSchema = z.object({
    firstName: z.string().min(2, 'First name must be at least 2 characters').max(50).regex(/^[a-zA-Z\s]*$/, 'First name can only contain letters and spaces'),
    lastName: z.string().min(2, 'Last name must be at least 2 characters').max(50).regex(/^[a-zA-Z\s]*$/, 'Last name can only contain letters and spaces'),
    email: z.string().email('Invalid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters').regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]*$/, 'Password must contain at least one uppercase letter, one lowercase letter, one number and one special character'),
    rememberMe: z.coerce.boolean().optional().default(false),
})

export type RegisterRequest = z.infer<typeof RegisterRequestSchema>