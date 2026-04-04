import { z } from 'zod'

export const CreateNotificationRequestSchema = z.object({
  userId: z.string().uuid(),
  title: z.string().min(1).max(255),
  content: z.string().min(1),
  actionUrl: z.string().max(500).optional(),
  notificationType: z.string().max(100).optional(),
})

export type CreateNotificationRequest = z.infer<typeof CreateNotificationRequestSchema>