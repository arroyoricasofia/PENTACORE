import { inject, Injectable, OnDestroy, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Transmit, Subscription } from '@adonisjs/transmit-client';
import { Observable, Subject, EMPTY } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class TransmitService implements OnDestroy {
  private readonly transmit: Transmit | null = null;
  private activeSubscriptions = new Map<string, Subscription>();
  private platformId = inject(PLATFORM_ID);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.transmit = new Transmit({
        baseUrl: environment.apiUrl,
      });
    }
  }

  subscribe<T>(channel: string): Observable<T> {
    if (!this.transmit) return EMPTY;

    const subject = new Subject<T>();

    if (this.activeSubscriptions.has(channel)) {
      const existing = this.activeSubscriptions.get(channel)!;
      existing.onMessage<T>((message) => {
        subject.next(message);
      });
      return subject.asObservable();
    }

    const subscription = this.transmit.subscription(channel);

    subscription.onMessage<T>((message) => {
      subject.next(message);
    });

    subscription
      .create()
      .then(() => {
        this.activeSubscriptions.set(channel, subscription);
      })
      .catch((error: unknown) => {
        subject.error(error);
      });

    return subject.asObservable();
  }

  unsubscribe(channel: string): void {
    if (!this.transmit) return;

    const subscription = this.activeSubscriptions.get(channel);
    if (subscription) {
      subscription.delete().then(() => {
        this.activeSubscriptions.delete(channel);
      });
    }
  }

  ngOnDestroy(): void {
    for (const [channel] of this.activeSubscriptions) {
      this.unsubscribe(channel);
    }
    if (this.transmit) {
      this.transmit.close();
    }
  }
}

