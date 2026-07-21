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
  companyName = signal<string>('PENTACORE');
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
    if (config['company_name']) {
      this.companyName.set(config['company_name']);
    }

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
      const root = document.documentElement;
      root.style.setProperty('--brand-primary-color', color);
      root.style.setProperty('--sidebar-bg', color);
      root.style.setProperty('--navbar-bg', color);

      root.style.setProperty('--p-secondary-background', color);
      root.style.setProperty('--p-secondary-hover-background', color);
      root.style.setProperty('--p-secondary-active-background', color);
      root.style.setProperty('--p-secondary-border-color', color);
      root.style.setProperty('--p-secondary-100', color);
      root.style.setProperty('--p-secondary-200', color);
      root.style.setProperty('--p-secondary-300', color);
      root.style.setProperty('--p-secondary-400', color);
      root.style.setProperty('--p-secondary-500', color);
      root.style.setProperty('--p-secondary-600', color);
      root.style.setProperty('--p-secondary-700', color);
      root.style.setProperty('--p-secondary-800', color);
      root.style.setProperty('--p-secondary-900', color);
    }
  }

  private updateFavicon(iconUrl: string): void {
    if (typeof document !== 'undefined') {
      const links: NodeListOf<HTMLLinkElement> = document.querySelectorAll("link[rel*='icon']");
      if (links.length > 0) {
        links.forEach((link) => (link.href = iconUrl));
      } else {
        const link = document.createElement('link');
        link.type = 'image/x-icon';
        link.rel = 'shortcut icon';
        link.href = iconUrl;
        document.getElementsByTagName('head')[0].appendChild(link);
      }
    }
  }
}
