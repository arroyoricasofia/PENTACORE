import { Injectable, inject, signal, TransferState, makeStateKey, PLATFORM_ID } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Meta, Title } from '@angular/platform-browser';
import { of, tap } from 'rxjs';
import { getImageUrl } from './get-image-url';
import { StoreBannerItem, GeneratedFaviconSet } from '@pentacore/validators';
import {DOCUMENT, isPlatformServer} from '@angular/common';

const CACHE_KEY = 'pentacore_brand_config';

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;

  if (h >= 0 && h < 60) {
    r = c; g = x; b = 0;
  } else if (h >= 60 && h < 120) {
    r = x; g = c; b = 0;
  } else if (h >= 120 && h < 180) {
    r = 0; g = c; b = x;
  } else if (h >= 180 && h < 240) {
    r = 0; g = x; b = c;
  } else if (h >= 240 && h < 300) {
    r = x; g = 0; b = c;
  } else if (h >= 300 && h < 360) {
    r = c; g = 0; b = x;
  }

  const rHex = Math.round((r + m) * 255).toString(16).padStart(2, '0');
  const gHex = Math.round((g + m) * 255).toString(16).padStart(2, '0');
  const bHex = Math.round((b + m) * 255).toString(16).padStart(2, '0');

  return `#${rHex}${gHex}${bHex}`;
}

export function generateThemeShades(baseHex: string) {
  let hex = (baseHex || '#0d47a1').trim();
  if (!hex.startsWith('#')) hex = `#${hex}`;
  if (hex.length === 4) {
    hex = `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  }
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) hex = '#0d47a1';

  const { h, s, l } = hexToHsl(hex);

  // We want to scale lightness towards 97% for light shades, and 12% for dark shades
  const getLightShade = (factor: number, satFactor: number) => {
    const targetL = l + (97 - l) * factor;
    const targetS = Math.max(s * satFactor, 15);
    return hslToHex(h, targetS, targetL);
  };

  const getDarkShade = (factor: number, satFactor: number) => {
    const targetL = l - (l - 12) * factor;
    const targetS = Math.min(s * satFactor, 100);
    return hslToHex(h, targetS, targetL);
  };

  return {
    50: getLightShade(0.95, 0.9),
    100: getLightShade(0.8, 0.92),
    200: getLightShade(0.6, 0.95),
    300: getLightShade(0.4, 0.98),
    400: getLightShade(0.2, 1.0),
    500: hex,
    600: getDarkShade(0.2, 1.0),
    700: getDarkShade(0.45, 1.05),
    800: getDarkShade(0.7, 1.1),
    900: getDarkShade(0.85, 1.15),
  };
}

import { BRAND_CONFIG_TOKEN } from '../tokens/brand-config.token';

export interface BrandConfig {
  company_name?: string;
  company_email?: string;
  company_location?: string;
  company_phone?: string;
  company_viber?: string;
  company_viber_url?: string;
  company_facebook?: string;
  company_facebook_url?: string;
  company_telegram?: string;
  company_telegram_url?: string;
  store_description?: string;
  portal_logo?: { url: string };
  store_logo?: { url: string };
  logo?: { url: string };
  portal_favicon?: { url: string } | Partial<GeneratedFaviconSet>;
  store_favicon?: { url: string } | Partial<GeneratedFaviconSet>;
  favicon?: { url: string } | Partial<GeneratedFaviconSet>;
  login_banner?: { url: string };
  store_banners?: StoreBannerItem[];
  primary_color?: string;
}

@Injectable({
  providedIn: 'root',
})
export class BrandThemeService {
  private http = inject(HttpClient);
  private meta = inject(Meta);
  private document = inject(DOCUMENT);
  private transferState = inject(TransferState);
  private BRAND_KEY = makeStateKey<BrandConfig>('brand-config');
  private titleService = inject(Title);
  private platformId = inject(PLATFORM_ID);
  private serverBrandConfig = inject(BRAND_CONFIG_TOKEN, { optional: true });

  logoUrl = signal<string | null>(null);
  faviconUrl = signal<string | null>(null);
  companyName = signal<string>('Pentacore');
  companyEmail = signal<string>('support@pentacore.ph');
  companyLocation = signal<string>('Mandaluyong City, Metro Manila, Philippines');
  companyPhone = signal<string>('092347523');
  companyViber = signal<string>('092347523');
  companyViberUrl = signal<string>('viber://chat?number=092347523');
  companyFacebook = signal<string>('PENTACORE');
  companyFacebookUrl = signal<string>('https://facebook.com/pentacore');
  companyTelegram = signal<string>('092347523');
  companyTelegramUrl = signal<string>('https://t.me/pentacore');
  storeDescription = signal<string>('');
  primaryColor = signal<string>('#0d47a1');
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
        const config = JSON.parse(cached) as BrandConfig;
        this.applyConfig(config);
      }
    } catch {
      // Ignore cache load failure on boot
    }
  }

  loadBrandSettings() {
    // 1. If running on the server and serverBrandConfig was injected by server.ts
    if (isPlatformServer(this.platformId)) {
      if (this.serverBrandConfig) {
        this.transferState.set(this.BRAND_KEY, this.serverBrandConfig);
        this.applyConfig(this.serverBrandConfig);
        return of(this.serverBrandConfig);
      }
      // If serverBrandConfig is null (e.g. during prerender or API unreachable), fallback to HTTP
      return this.http
        .get<BrandConfig>('brand', {
          headers: { 'Cache-Control': 'no-store' },
        })
        .pipe(
          tap((config) => {
            this.transferState.set(this.BRAND_KEY, config);
            this.applyConfig(config);
          })
        );
    }

    // 2. If running on the browser, check TransferState first
    const cachedFromSsr = this.transferState.get(this.BRAND_KEY, null);
    if (cachedFromSsr) {
      this.transferState.remove(this.BRAND_KEY);
      this.applyConfig(cachedFromSsr);
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(cachedFromSsr));
        } catch {
          // catch
        }
      }
      return of(cachedFromSsr);
    }

    // 3. Fallback to API if TransferState was not populated
    return this.http
      .get<BrandConfig>('brand', {
        headers: { 'Cache-Control': 'no-store' },
      })
      .pipe(
        tap((config) => {
          if (typeof window !== 'undefined' && window.localStorage) {
            try {
              localStorage.setItem(CACHE_KEY, JSON.stringify(config));
            } catch {
              // Ignore cache write failure
            }
          }
          this.applyConfig(config);
        })
      );
  }

  private applyConfig(config: BrandConfig): void {
    const rawName = config.company_name?.trim();
    const effectiveName = rawName && rawName !== 'No company name' ? rawName : 'Pentacore';
    this.companyName.set(effectiveName);
    this.titleService.setTitle(`${effectiveName} | Shop Products`);
    this.meta.updateTag({ property: 'og:title', content: `${effectiveName} | Shop Products` });

    if (config.company_email) {
      this.companyEmail.set(config.company_email);
    }

    if (config.company_location) {
      this.companyLocation.set(config.company_location);
    }

    if (config.company_phone) {
      this.companyPhone.set(config.company_phone);
    }

    if (config.company_viber) {
      this.companyViber.set(config.company_viber);
    }

    if (config.company_viber_url) {
      this.companyViberUrl.set(config.company_viber_url);
    }

    if (config.company_facebook) {
      this.companyFacebook.set(config.company_facebook);
    }

    if (config.company_facebook_url) {
      this.companyFacebookUrl.set(config.company_facebook_url);
    }

    if (config.company_telegram) {
      this.companyTelegram.set(config.company_telegram);
    }

    if (config.company_telegram_url) {
      this.companyTelegramUrl.set(config.company_telegram_url);
    }

    if (config.store_description) {
      this.storeDescription.set(config.store_description);
      this.updateMetaDescription(config.store_description);
    }

    const storeLogo = config.store_logo || config.logo;
    if (storeLogo?.url) {
      const url = getImageUrl(storeLogo.url);
      this.logoUrl.set(url);
      this.meta.updateTag({ property: 'og:image', content: url });
    }

    const storeFavicon = config.store_favicon || config.favicon;
    if (storeFavicon) {
      const url = typeof storeFavicon === 'string' ? storeFavicon : storeFavicon.url;
      if (url) {
        const fullFaviconUrl = getImageUrl(url);
        this.faviconUrl.set(fullFaviconUrl);
      }
      this.updateFavicon(storeFavicon);
    }

    if (config.login_banner?.url) {
      this.loginBannerUrl.set(getImageUrl(config.login_banner.url));
    }

    if (Array.isArray(config.store_banners)) {
      const banners = config.store_banners.map((b: StoreBannerItem) => ({
        ...b,
        fullUrl: getImageUrl(b.url),
      }));
      this.storeBanners.set(banners);
    }

    const effectivePrimary = config.primary_color || '#0d47a1';
    this.primaryColor.set(effectivePrimary);
    this.applyPrimaryColor(effectivePrimary);
  }

  private applyPrimaryColor(color: string): void {
    const root = this.document.documentElement;
    const shades = generateThemeShades(color);

    root.style.setProperty('--brand-primary-color', color);
    root.style.setProperty('--sidebar-bg', color);
    root.style.setProperty('--navbar-bg', color);

    // Set PrimeNG primary theme variables
    root.style.setProperty('--p-primary-50', shades[50]);
    root.style.setProperty('--p-primary-100', shades[100]);
    root.style.setProperty('--p-primary-200', shades[200]);
    root.style.setProperty('--p-primary-300', shades[300]);
    root.style.setProperty('--p-primary-400', shades[400]);
    root.style.setProperty('--p-primary-500', shades[500]);
    root.style.setProperty('--p-primary-600', shades[600]);
    root.style.setProperty('--p-primary-700', shades[700]);
    root.style.setProperty('--p-primary-800', shades[800]);
    root.style.setProperty('--p-primary-900', shades[900]);

    root.style.setProperty('--p-primary-color', shades[500]);
    root.style.setProperty('--p-primary-contrast-color', '#ffffff');
    root.style.setProperty('--p-primary-hover-color', '#ffffff');
    root.style.setProperty('--p-primary-active-color', '#ffffff');
    root.style.setProperty('--p-primary-background', shades[500]);
    root.style.setProperty('--p-primary-hover-background', shades[600]);
    root.style.setProperty('--p-primary-active-background', shades[700]);
    root.style.setProperty('--p-primary-border-color', shades[500]);

    // Enforce white text on all p-button primary components
    root.style.setProperty('--p-button-primary-color', '#ffffff');
    root.style.setProperty('--p-button-primary-hover-color', '#ffffff');
    root.style.setProperty('--p-button-primary-active-color', '#ffffff');

    // Set PrimeNG Checkbox theme variables
    root.style.setProperty('--p-checkbox-checked-background', shades[500]);
    root.style.setProperty('--p-checkbox-checked-hover-background', shades[600]);
    root.style.setProperty('--p-checkbox-checked-border-color', shades[500]);
    root.style.setProperty('--p-checkbox-checked-hover-border-color', shades[600]);

    // Set PrimeNG RadioButton theme variables
    root.style.setProperty('--p-radiobutton-checked-background', shades[500]);
    root.style.setProperty('--p-radiobutton-checked-hover-background', shades[600]);
    root.style.setProperty('--p-radiobutton-checked-border-color', shades[500]);
    root.style.setProperty('--p-radiobutton-checked-hover-border-color', shades[600]);
  }

  private updateMetaDescription(description: string): void {
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:description', content: description });
  }

  private updateFavicon(
    faviconData: string | Partial<GeneratedFaviconSet> | null | undefined
  ): void {
    if (!faviconData) return;

    // Remove any obsolete or non-standard link tags from the DOM (e.g. 64x64)
    const head = this.document.head || this.document.getElementsByTagName('head')[0];
    if (head) {
      const obsoleteLinks = head.querySelectorAll("link[sizes='64x64']");
      obsoleteLinks.forEach((el) => el.remove());
    }

    if (typeof faviconData === 'string') {
      const fullUrl = getImageUrl(faviconData);
      this.setLinkTag('shortcut icon', 'image/x-icon', fullUrl);
      this.setLinkTag('icon', 'image/x-icon', fullUrl);
      return;
    }

    // 1. Root / ICO fallback
    if (faviconData.ico?.url) {
      const icoUrl = getImageUrl(faviconData.ico.url);
      this.setLinkTag('shortcut icon', 'image/x-icon', icoUrl);
      this.setLinkTag('icon', 'image/x-icon', icoUrl);
    } else if (faviconData.url) {
      const mainUrl = getImageUrl(faviconData.url);
      this.setLinkTag('shortcut icon', 'image/x-icon', mainUrl);
      this.setLinkTag('icon', 'image/x-icon', mainUrl);
    }

    // 2. Multi-size PNG variants
    if (faviconData.png16?.url) {
      this.setLinkTag('icon', 'image/png', getImageUrl(faviconData.png16.url), '16x16');
    }
    if (faviconData.png32?.url) {
      this.setLinkTag('icon', 'image/png', getImageUrl(faviconData.png32.url), '32x32');
    }
    if (faviconData.png48?.url) {
      this.setLinkTag('icon', 'image/png', getImageUrl(faviconData.png48.url), '48x48');
    }
    if (faviconData.androidChrome192?.url) {
      this.setLinkTag('icon', 'image/png', getImageUrl(faviconData.androidChrome192.url), '192x192');
    }
    if (faviconData.androidChrome512?.url) {
      this.setLinkTag('icon', 'image/png', getImageUrl(faviconData.androidChrome512.url), '512x512');
    }

    // 3. Apple Touch Icon (Safari & Opera Speed Dial)
    if (faviconData.appleTouchIcon?.url) {
      this.setLinkTag('apple-touch-icon', 'image/png', getImageUrl(faviconData.appleTouchIcon.url), '180x180');
    }
  }

  private setLinkTag(rel: string, type: string, href: string, sizes?: string): void {
    const head = this.document.head || this.document.getElementsByTagName('head')[0];
    if (!head) return;

    // Find existing link matching rel and sizes exactly
    const existingLinks = Array.from(head.querySelectorAll<HTMLLinkElement>('link'));
    const match = existingLinks.find((l) => {
      const relAttr = l.getAttribute('rel')?.toLowerCase();
      const relMatches = relAttr === rel.toLowerCase();
      const sizeAttr = l.getAttribute('sizes');
      const sizeMatches = sizes ? sizeAttr === sizes : !sizeAttr;
      return relMatches && sizeMatches;
    });

    // Create a new link node and replace to force browser engine reload (Firefox, Safari, Opera)
    const newLink = this.document.createElement('link');
    newLink.rel = rel;
    newLink.type = type;
    if (sizes) {
      newLink.setAttribute('sizes', sizes);
    }
    newLink.href = href;

    if (match) {
      if (match.parentNode) {
        match.parentNode.replaceChild(newLink, match);
      } else {
        match.href = href;
      }
    } else {
      head.appendChild(newLink);
    }
  }
}
