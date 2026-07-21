import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';
import { getImageUrl } from './get-image-url';
import { StoreBannerItem } from '@pentacore/validators';

const CACHE_KEY = 'pentacore_brand_config';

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

  constructor() {
    this.applyCachedSettings();
  }

  private applyCachedSettings(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const config = JSON.parse(cached);
        this.applyConfig(config);
      }
    } catch {}
  }

  loadBrandSettings() {
    return this.http
      .get<Record<string, any>>('brand', {
        headers: { 'Cache-Control': 'no-store' },
      })
      .pipe(
        tap((config) => {
          if (typeof window !== 'undefined' && window.localStorage) {
            try {
              localStorage.setItem(CACHE_KEY, JSON.stringify(config));
            } catch {}
          }
          this.applyConfig(config);
        })
      );
  }

  private applyConfig(config: Record<string, any>): void {
    const storeLogo = config['store_logo'] || config['logo'];
    if (storeLogo?.url) {
      this.logoUrl.set(getImageUrl(storeLogo.url));
    }

    const storeFavicon = config['store_favicon'] || config['favicon'];
    if (storeFavicon?.url) {
      const fullFaviconUrl = getImageUrl(storeFavicon.url);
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
  }

  private applyPrimaryColor(color: string): void {
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--brand-primary-color', color);
      document.documentElement.style.setProperty('--sidebar-bg', color);
      document.documentElement.style.setProperty('--navbar-bg', color);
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
