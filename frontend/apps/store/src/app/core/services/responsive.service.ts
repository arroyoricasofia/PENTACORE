import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

@Injectable({
  providedIn: 'root',
})
export class ResponsiveService {
  private platformId = inject(PLATFORM_ID);
  readonly isDesktop = signal(true);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      const media = window.matchMedia('(min-width: 993px)');
      this.isDesktop.set(media.matches);
      media.addEventListener('change', (e: MediaQueryListEvent) => {
        this.isDesktop.set(e.matches);
      });
    }
  }
}
