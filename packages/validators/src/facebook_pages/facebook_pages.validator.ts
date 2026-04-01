import { z } from 'zod'

export const CreateFacebookPageRequestSchema = z.object({
  pageId: z.string().min(1, 'Page ID is required'),
  name: z.string().min(1, 'Page name is required'),
  accessToken: z.string().min(1, 'Access token is required'),
})

export type CreateFacebookPageRequest = z.infer<typeof CreateFacebookPageRequestSchema>

export const UpdateFacebookPageRequestSchema = z.object({
  name: z.string().min(1).optional(),
  accessToken: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
})

export type UpdateFacebookPageRequest = z.infer<typeof UpdateFacebookPageRequestSchema>
