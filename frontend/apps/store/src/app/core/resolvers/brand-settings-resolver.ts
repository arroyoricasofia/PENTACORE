import { ResolveFn } from '@angular/router';
import {BrandConfig, BrandThemeService} from '../services/brand-theme.service';
import {inject} from '@angular/core';
import {catchError, of} from 'rxjs';

export const brandSettingsResolver: ResolveFn<BrandConfig | null> = () => {
  const brandThemeService = inject(BrandThemeService);
  return brandThemeService.loadBrandSettings().pipe(
    catchError((err) => {
      console.error('brand resolver failed', err);
      return of(null);
    })
  );
};
