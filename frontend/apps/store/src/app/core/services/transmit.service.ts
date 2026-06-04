import { inject, Injectable, OnDestroy, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Transmit } from '@adonisjs/transmit-client';
import { Observable, EMPTY } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class TransmitService implements OnDestroy {
  private readonly transmit: Transmit | null = null;
  private readonly platformId = inject(PLATFORM_ID);

  // Tracks channels we have active server subscriptions for.
  // Using a Set (not a Map) since the Transmit client already deduplicates
  // Subscription objects internally via its own channel → Subscription map.
  private readonly activeChannels = new Set<string>();

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.transmit = new Transmit({
        baseUrl: environment.apiUrl,
        // Prevent permanent SSE closure after repeated reconnect failures.
        // The default of 5 means the EventSource is permanently closed after
        // just 5 consecutive error events, forcing a full page reload to recover.
        maxReconnectAttempts: Infinity,
      });
    }
  }

  subscribe<T>(channel: string): Observable<T> {
    if (!this.transmit) return EMPTY;

    // The Transmit client deduplicates subscriptions internally — calling
    // subscription() with the same channel name returns the same object.
    const subscription = this.transmit.subscription(channel);
    this.activeChannels.add(channel);

    return new Observable<T>(observer => {
      // onMessage() returns a cleanup function that removes only this specific
      // handler from the subscription's internal handler Set. This prevents
      // handler accumulation on repeated subscribe() calls for the same channel
      // (e.g., on auth re-initialization after navigating between routes).
      const removeHandler = subscription.onMessage<T>(message => {
        observer.next(message);
      });

      // Initiate the server-side channel subscription (idempotent if already created).
      subscription.create().catch((err: unknown) => {
        observer.error(err);
      });

      // RxJS teardown: remove only our handler on unsubscription. This leaves
      // the underlying SSE subscription intact for any other listeners.
      return () => {
        removeHandler();
      };
    });
  }

  unsubscribe(channel: string): void {
    if (!this.transmit || !this.activeChannels.has(channel)) return;

    // Remove from our Set synchronously first. This prevents a rapid
    // teardown → bootstrap cycle from re-using a subscription that is
    // concurrently being deleted on the server side.
    this.activeChannels.delete(channel);

    const subscription = this.transmit.subscription(channel);
    if (subscription.isCreated) {
      subscription.delete().catch(() => {
        // Suppress deletion errors (e.g. if already deleted or disconnected)
      });
    }
  }

  ngOnDestroy(): void {
    // Close the underlying SSE EventSource; active channels are cleaned up
    // by the browser closing the connection.
    this.transmit?.close();
  }
}
