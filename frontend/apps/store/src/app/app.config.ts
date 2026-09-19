import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { routes } from './app.routes';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { PentacoreTheme } from '@pentacore/theme';
import { BrandThemeService } from './core/services/brand-theme.service';
import {
  provideHttpClient,
  withFetch,
  withInterceptors,
  withXsrfConfiguration,
} from '@angular/common/http';
import { catchError, of, switchMap } from 'rxjs';
import { apiInterceptor } from './core/interceptors/api-interceptor';
import { apiResponseInterceptor } from './core/interceptors/api-response-interceptor';
import { ssrCookieInterceptor } from './core/interceptors/ssr-cookie-interceptor';
import { AuthService } from './core/services/auth-service';
import { ShopCategoryApi } from './features/shop/services/shop-category-api';
import { ConfirmationService, MessageService } from 'primeng/api';

export const appConfig: ApplicationConfig = {
  providers: [
    provideClientHydration(withEventReplay()),
    provideAnimationsAsync(),
    providePrimeNG({
      theme: {
        preset: PentacoreTheme,
        options: {
          darkModeSelector: '.dark-mode',
        },
      },
    }),
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' })
    ),
    provideHttpClient(
      withFetch(),
      withInterceptors([apiInterceptor, ssrCookieInterceptor, apiResponseInterceptor]),
      withXsrfConfiguration({
        cookieName: 'XSRF-TOKEN',
        headerName: 'X-XSRF-TOKEN',
      })
    ),
    provideAppInitializer(() => {
      const brandThemeService = inject(BrandThemeService);
      const authService = inject(AuthService);
      const categoryApi = inject(ShopCategoryApi);

      return brandThemeService.loadBrandSettings().pipe(
        catchError(() => of(null)),
        switchMap(() => authService.initApp()),
        catchError(() => of(null)),
        switchMap(() => categoryApi.loadCategories()),
        catchError(() => of([]))
      );
    }),
    MessageService,
    ConfirmationService,
  ],
};