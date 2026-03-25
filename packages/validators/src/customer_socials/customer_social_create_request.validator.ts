import { z } from 'zod';
import { SocialPlatform } from '@pentacore/models';

export const CustomerSocialCreateRequestSchema = z.object({
    platform: z.enum(SocialPlatform),
    url: z.url()
});

export type CustomerSocialCreateRequest = z.infer<typeof CustomerSocialCreateRequestSchema>;
