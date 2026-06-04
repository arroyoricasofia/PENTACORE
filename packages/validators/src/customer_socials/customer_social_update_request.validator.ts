import { z } from 'zod';
import { SocialPlatform } from '@pentacore/models';

export const CustomerSocialUpdateRequestSchema = z.object({
    platform: z.enum(SocialPlatform).optional(),
    url: z.string().min(1).optional()
});

export type CustomerSocialUpdateRequest = z.infer<typeof CustomerSocialUpdateRequestSchema>;
