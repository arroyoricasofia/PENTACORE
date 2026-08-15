import { InjectionToken } from '@angular/core';
import type { BrandConfig } from '../services/brand-theme.service';

export const BRAND_CONFIG_TOKEN = new InjectionToken<BrandConfig | null>('BRAND_CONFIG_TOKEN');
