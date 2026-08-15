import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { BrandThemeService, BrandConfig } from './brand-theme.service';
import { BRAND_CONFIG_TOKEN } from '../tokens/brand-config.token';
import { PLATFORM_ID, TransferState, makeStateKey } from '@angular/core';
import { firstValueFrom } from 'rxjs';

describe('BrandThemeService SSR & TransferState Integration', () => {
  let service: BrandThemeService;
  let httpMock: HttpTestingController;

  const mockBrandConfig: BrandConfig = {
    company_name: 'Custom Timber Corp',
    primary_color: '#0055aa',
    store_favicon: {
      url: '/uploads/brand-assets/favicons/store/favicon-32x32.png',
      ico: { url: '/uploads/brand-assets/favicons/store/favicon.ico' },
      png16: { url: '/uploads/brand-assets/favicons/store/favicon-16x16.png' },
      png32: { url: '/uploads/brand-assets/favicons/store/favicon-32x32.png' },
      androidChrome192: { url: '/uploads/brand-assets/favicons/store/android-chrome-192x192.png' },
      appleTouchIcon: { url: '/uploads/brand-assets/favicons/store/apple-touch-icon.png' },
    },
  };

  describe('Server-Side Rendering (isPlatformServer)', () => {
    it('should use injected BRAND_CONFIG_TOKEN on the server and populate TransferState', async () => {
      TestBed.configureTestingModule({
        providers: [
          BrandThemeService,
          provideHttpClient(),
          provideHttpClientTesting(),
          { provide: PLATFORM_ID, useValue: 'server' },
          { provide: BRAND_CONFIG_TOKEN, useValue: mockBrandConfig },
        ],
      });

      service = TestBed.inject(BrandThemeService);
      const transferState = TestBed.inject(TransferState);

      const result = await firstValueFrom(service.loadBrandSettings());
      expect(result).toEqual(mockBrandConfig);
      expect(service.companyName()).toBe('Custom Timber Corp');

      const brandKey = makeStateKey<BrandConfig>('brand-config');
      expect(transferState.get(brandKey, null)).toEqual(mockBrandConfig);
    });
  });

  describe('Browser Hydration (isPlatformBrowser)', () => {
    it('should read from TransferState on hydration without triggering HTTP request', async () => {
      TestBed.configureTestingModule({
        providers: [
          BrandThemeService,
          provideHttpClient(),
          provideHttpClientTesting(),
          { provide: PLATFORM_ID, useValue: 'browser' },
        ],
      });

      const transferState = TestBed.inject(TransferState);
      const brandKey = makeStateKey<BrandConfig>('brand-config');
      transferState.set(brandKey, mockBrandConfig);

      service = TestBed.inject(BrandThemeService);
      httpMock = TestBed.inject(HttpTestingController);

      const result = await firstValueFrom(service.loadBrandSettings());
      expect(result).toEqual(mockBrandConfig);
      expect(service.companyName()).toBe('Custom Timber Corp');

      // Ensure no HTTP request was fired since TransferState provided the payload
      httpMock.expectNone('brand');
    });

    it('should fallback to HTTP if TransferState is empty on client', async () => {
      TestBed.configureTestingModule({
        providers: [
          BrandThemeService,
          provideHttpClient(),
          provideHttpClientTesting(),
          { provide: PLATFORM_ID, useValue: 'browser' },
        ],
      });

      service = TestBed.inject(BrandThemeService);
      httpMock = TestBed.inject(HttpTestingController);

      const promise = firstValueFrom(service.loadBrandSettings());

      const req = httpMock.expectOne('brand');
      expect(req.request.method).toBe('GET');
      req.flush(mockBrandConfig);

      const result = await promise;
      expect(result).toEqual(mockBrandConfig);
      expect(service.companyName()).toBe('Custom Timber Corp');
    });
  });
});
