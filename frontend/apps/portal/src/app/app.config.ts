import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withPreloading,
  PreloadAllModules,
  withInMemoryScrolling,
} from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { routes } from './app.routes';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { PentacoreTheme } from '@pentacore/theme';
import { provideHttpClient, withInterceptors, withXsrfConfiguration } from '@angular/common/http';
import { apiInterceptor } from './core/interceptors/api-interceptor';
import { apiResponseInterceptor } from './core/interceptors/api-response-interceptor';
import { AuthService } from './core/services/auth-service';
import { ConfirmationService, MessageService } from 'primeng/api';

export const appConfig: ApplicationConfig = {
  providers: [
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
    MessageService,
    ConfirmationService,
    provideRouter(
      routes,
      withComponentInputBinding(),
      withPreloading(PreloadAllModules),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' })
    ),
    provideHttpClient(
      withInterceptors([apiInterceptor, apiResponseInterceptor]),
      withXsrfConfiguration({
        cookieName: 'XSRF-TOKEN',
        headerName: 'X-XSRF-TOKEN',
      })
    ),
    provideAppInitializer(() => {
      const authService = inject(AuthService);
      return authService.initApp();
    }),
  ],
};
