import {
  Directive,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  inject,
  PLATFORM_ID,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

@Directive({
  selector: '[appInfiniteScroll]',
  standalone: true,
})
export class InfiniteScrollDirective implements OnInit, OnDestroy {
  private element = inject(ElementRef);
  private platformId = inject(PLATFORM_ID);

  @Input() scrollThreshold = '400px';
  @Input() scrollDisabled = false;
  @Output() appInfiniteScroll = new EventEmitter<void>();

  private observer?: IntersectionObserver;

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      // Small delay to ensure the DOM is stable and avoid NG0100
      setTimeout(() => this.setupObserver(), 0);
    }
  }

  ngOnDestroy() {
    this.observer?.disconnect();
  }

  private setupObserver() {
    const scrollContainer = document.getElementById('store-scroll-container');
    const options = {
      root: scrollContainer ?? null,
      rootMargin: `0px 0px ${this.scrollThreshold} 0px`,
      threshold: 0.1,
    };

    this.observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !this.scrollDisabled) {
        this.appInfiniteScroll.emit();
      }
    }, options);

    this.observer.observe(this.element.nativeElement);
  }
}
