import { z } from 'zod';
import { SocialPlatform } from '@pentacore/models';

export const CustomerSocialCreateRequestSchema = z.object({
    platform: z.nativeEnum(SocialPlatform),
    url: z.string().url()
});

export type CustomerSocialCreateRequest = z.infer<typeof CustomerSocialCreateRequestSchema>;
