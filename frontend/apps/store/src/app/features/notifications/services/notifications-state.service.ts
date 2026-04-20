import { effect, inject, Injectable, OnDestroy, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../core/services/auth-service';
import { TransmitService } from '../../../core/services/transmit.service';
import { NotificationsApiService } from './notifications-api.service';
import { NotificationDto } from '@pentacore/models';

interface NotificationEvent {
  type: 'new_notification';
  notification: NotificationDto;
}

@Injectable({ providedIn: 'root' })
export class NotificationsStateService implements OnDestroy {
  private auth = inject(AuthService);
  private transmit = inject(TransmitService);
  private api = inject(NotificationsApiService);

  // Public reactive state
  readonly notifications = signal<NotificationDto[]>([]);
  readonly unreadCount = signal<number>(0);

  private activeChannel: string | null = null;
  private transmitSub: Subscription | null = null;

  constructor() {
    // React to login/logout via effect on the currentUser signal
    effect(() => {
      const user = this.auth.currentUser();
      if (user) {
        this.bootstrap(user.id);
      } else {
        this.teardown();
      }
    });
  }

  private bootstrap(userId: string) {
    // Prevent duplicate channel subscriptions when the auth signal re-emits.
    this.teardown();

    // Fetch initial data
    this.api.getUnreadCount().subscribe((count) => this.unreadCount.set(count));
    this.api
      .index(1, 20)
      .subscribe((result) => this.notifications.set(Array.isArray(result.data) ? result.data : []));

    // Subscribe to real-time channel
    const channel = `notifications/${userId}`;
    this.activeChannel = channel;

    this.transmitSub = this.transmit
      .subscribe<NotificationEvent>(channel)
      .subscribe((event) => {
        if (event.type === 'new_notification') {
          // Prepend notification to the list
          this.notifications.update((current) => [
            event.notification,
            ...(Array.isArray(current) ? current : []),
          ]);
          // Increment unread badge
          this.unreadCount.update((n) => n + 1);
        }
      });
  }

  private teardown() {
    if (this.transmitSub) {
      this.transmitSub.unsubscribe();
      this.transmitSub = null;
    }
    if (this.activeChannel) {
      this.transmit.unsubscribe(this.activeChannel);
      this.activeChannel = null;
    }
    this.notifications.set([]);
    this.unreadCount.set(0);
  }

  markAsRead(id: number) {
    this.api.markAsRead(id).subscribe(() => {
      this.notifications.update((list) =>
        list.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      this.unreadCount.update((n) => Math.max(0, n - 1));
    });
  }

  markAllAsRead() {
    this.api.markAllAsRead().subscribe(() => {
      this.notifications.update((list) => list.map((n) => ({ ...n, isRead: true })));
      this.unreadCount.set(0);
    });
  }

  remove(id: number) {
    this.api.destroy(id).subscribe(() => {
      const wasUnread = this.notifications().find((n) => n.id === id)?.isRead === false;
      this.notifications.update((list) => list.filter((n) => n.id !== id));
      if (wasUnread) this.unreadCount.update((n) => Math.max(0, n - 1));
    });
  }

  ngOnDestroy() {
    this.teardown();
  }
}
