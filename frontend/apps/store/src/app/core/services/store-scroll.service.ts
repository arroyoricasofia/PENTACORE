import { Injectable, inject, signal } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class StoreScrollService {
  private router = inject(Router);
  private scrollContainer: HTMLElement | null = null;

  readonly scrollY = signal<number>(0);
  readonly isScrolled = signal<boolean>(false);
  readonly isHeaderVisible = signal<boolean>(true);

  private lastScrollY = 0;
  private scrollEndTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly SCROLL_STOP_DELAY_MS = 500;

  constructor() {
    this.router.events
      ?.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      ?.subscribe(() => {
        this.scrollToTop('instant');
      });
  }

  registerContainer(element: HTMLElement | null): void {
    this.scrollContainer = element;
  }

  handleScroll(event: Event): void {
    const target = event.target as HTMLElement;
    const currentScrollY = target ? target.scrollTop : 0;

    this.scrollY.set(currentScrollY);

    if (this.scrollEndTimer) {
      clearTimeout(this.scrollEndTimer);
      this.scrollEndTimer = null;
    }

    if (currentScrollY <= 10) {
      this.isHeaderVisible.set(true);
      this.isScrolled.set(false);
      this.lastScrollY = currentScrollY;
      return;
    }

    this.isScrolled.set(true);
    const delta = currentScrollY - this.lastScrollY;

    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 960;
    if (isMobile) {
      // In mobile mode, keep header visible when scrolling downward
      this.isHeaderVisible.set(true);
    } else if (delta > 8) {
      // Scroll down on desktop -> hide header while actively scrolling
      this.isHeaderVisible.set(false);
    } else if (delta < -8) {
      // Scroll up on desktop -> reveal header
      this.isHeaderVisible.set(true);
    }

    this.lastScrollY = currentScrollY;

    // Automatically reveal the header once the user stops scrolling
    this.scrollEndTimer = setTimeout(() => {
      this.isHeaderVisible.set(true);
      this.scrollEndTimer = null;
    }, this.SCROLL_STOP_DELAY_MS);
  }

  scrollToTop(behavior: ScrollBehavior = 'smooth'): void {
    if (this.scrollEndTimer) {
      clearTimeout(this.scrollEndTimer);
      this.scrollEndTimer = null;
    }
    this.isHeaderVisible.set(true);
    this.isScrolled.set(false);
    this.lastScrollY = 0;

    if (this.scrollContainer) {
      this.scrollContainer.scrollTo({ top: 0, behavior });
    } else if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior });
    }
  }

  scrollTo(options: ScrollToOptions): void {
    if (this.scrollContainer) {
      this.scrollContainer.scrollTo(options);
    } else if (typeof window !== 'undefined') {
      window.scrollTo(options);
    }
  }
}
