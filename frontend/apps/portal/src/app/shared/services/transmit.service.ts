import { Injectable, OnDestroy } from '@angular/core';
import { Transmit, Subscription } from '@adonisjs/transmit-client';
import { Observable, Subject } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class TransmitService implements OnDestroy {
  private transmit: Transmit;
  private activeSubscriptions = new Map<string, Subscription>();

  constructor() {
    this.transmit = new Transmit({
      baseUrl: environment.apiUrl,
    });
  }

  subscribe<T>(channel: string): Observable<T> {
    const subject = new Subject<T>();

    // Reuse existing subscription if already active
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

    subscription.create().then(() => {
      this.activeSubscriptions.set(channel, subscription);
    });

    return subject.asObservable();
  }

  unsubscribe(channel: string): void {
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
    this.transmit.close();
  }
}
