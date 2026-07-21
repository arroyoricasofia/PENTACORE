import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';
import { getImageUrl } from './get-image-url';

const CACHE_KEY = 'pentacore_brand_config';

@Injectable({
  providedIn: 'root',
})
export class BrandThemeService {
  private http = inject(HttpClient);

  logoUrl = signal<string | null>(null);
  faviconUrl = signal<string | null>(null);
  primaryColor = signal<string>('#3b82f6');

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
    const portalLogo = config['portal_logo'] || config['logo'];
    if (portalLogo?.url) {
      this.logoUrl.set(getImageUrl(portalLogo.url));
    }

    const portalFavicon = config['portal_favicon'] || config['favicon'];
    if (portalFavicon?.url) {
      const fullFaviconUrl = getImageUrl(portalFavicon.url);
      this.faviconUrl.set(fullFaviconUrl);
      this.updateFavicon(fullFaviconUrl);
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
