import { z } from 'zod';
import { SocialPlatform } from '@pentacore/models';

export const CustomerSocialUpdateRequestSchema = z.object({
    platform: z.nativeEnum(SocialPlatform).optional(),
    url: z.string().url().optional()
});

export type CustomerSocialUpdateRequest = z.infer<typeof CustomerSocialUpdateRequestSchema>;
