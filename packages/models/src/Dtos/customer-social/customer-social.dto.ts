import { SocialPlatform } from '../../enums/social_platform.js';

export interface CustomerSocial {
  id: number;
  userId: string;
  platform: SocialPlatform;
  url: string;
  createdAt: string| null;
  updatedAt: string | null;
}
