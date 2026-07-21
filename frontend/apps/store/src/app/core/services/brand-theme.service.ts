import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';
import { getImageUrl } from './get-image-url';
import { StoreBannerItem } from '@pentacore/validators';

@Injectable({
  providedIn: 'root',
})
export class BrandThemeService {
  private http = inject(HttpClient);

  logoUrl = signal<string | null>(null);
  faviconUrl = signal<string | null>(null);
  primaryColor = signal<string>('#3b82f6');
  loginBannerUrl = signal<string | null>(null);
  storeBanners = signal<StoreBannerItem[]>([]);

  loadBrandSettings() {
    return this.http.get<Record<string, any>>('brand').pipe(
      tap((config) => {
        if (config['logo']?.url) {
          this.logoUrl.set(getImageUrl(config['logo'].url));
        }

        if (config['favicon']?.url) {
          const fullFaviconUrl = getImageUrl(config['favicon'].url);
          this.faviconUrl.set(fullFaviconUrl);
          this.updateFavicon(fullFaviconUrl);
        }

        if (config['login_banner']?.url) {
          this.loginBannerUrl.set(getImageUrl(config['login_banner'].url));
        }

        if (Array.isArray(config['store_banners'])) {
          const banners = config['store_banners'].map((b: StoreBannerItem) => ({
            ...b,
            fullUrl: getImageUrl(b.url),
          }));
          this.storeBanners.set(banners);
        }

        if (config['primary_color']) {
          this.primaryColor.set(config['primary_color']);
          this.applyPrimaryColor(config['primary_color']);
        }
      })
    );
  }

  private applyPrimaryColor(color: string): void {
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--primary-color', color);
      document.documentElement.style.setProperty('--p-primary-color', color);
    }
  }

  private updateFavicon(iconUrl: string): void {
    if (typeof document !== 'undefined') {
      let link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
      if (!link) {
        link = document.createElement('link');
        link.type = 'image/x-icon';
        link.rel = 'shortcut icon';
        document.getElementsByTagName('head')[0].appendChild(link);
      }
      link.href = iconUrl;
    }
  }
}
