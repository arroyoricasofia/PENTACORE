import { effect, inject, Injectable, OnDestroy, signal } from '@angular/core';
import { interval, Subscription } from 'rxjs';
import { AuthService } from '../../../core/services/auth-service';
import { TransmitService } from '../../../core/services/transmit.service';
import { NotificationsApiService } from './notifications-api.service';
import { NotificationDto } from '@pentacore/models';
import { MessageService } from 'primeng/api';

interface NotificationEvent {
  type: 'new_notification';
  notification: NotificationDto;
}

@Injectable({ providedIn: 'root' })
export class NotificationsStateService implements OnDestroy {
  private auth = inject(AuthService);
  private transmit = inject(TransmitService);
  private api = inject(NotificationsApiService);
  private messageService = inject(MessageService);

  // Public reactive state
  readonly notifications = signal<NotificationDto[]>([]);
  readonly unreadCount = signal<number>(0);

  private activeChannel: string | null = null;
  private transmitSub: Subscription | null = null;
  private pollSub: Subscription | null = null;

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
    this.api.getUnreadCount().subscribe({
      next: count => this.unreadCount.set(count),
      error: err => {
        this.messageService.add({
          severity: 'error',
          summary: 'Notifications Unavailable',
          detail: err.error?.message || 'Unable to load your unread notification count.',
        });
      },
    });
    this.api.index(1, 20).subscribe({
      next: result => this.notifications.set(Array.isArray(result.data) ? result.data : []),
      error: err => {
        this.messageService.add({
          severity: 'error',
          summary: 'Notifications Unavailable',
          detail: err.error?.message || 'Unable to load your notifications right now.',
        });
      },
    });

    // Subscribe to real-time channel
    const channel = `notifications/${userId}`;
    this.activeChannel = channel;

    this.transmitSub = this.transmit.subscribe<NotificationEvent>(channel).subscribe(event => {
      if (event.type === 'new_notification') {
        // Prepend notification to the list
        this.notifications.update(current => [
          event.notification,
          ...(Array.isArray(current) ? current : []),
        ]);
        // Increment unread badge
        this.unreadCount.update(n => n + 1);
      }
    });

    // Fallback: poll the unread count every 60 s to self-correct in case the
    // SSE connection silently drops (e.g., a proxy closed it between pings).
    // We only bump the count upwards to avoid clobbering optimistic mark-as-read.
    this.pollSub = interval(60_000).subscribe(() => {
      this.api.getUnreadCount().subscribe({
        next: count => {
          if (count > this.unreadCount()) {
            this.unreadCount.set(count);
          }
        },
        error: () => {
          // Silent – polling is a safety net, not the primary path.
        },
      });
    });
  }

  private teardown() {
    if (this.transmitSub) {
      this.transmitSub.unsubscribe();
      this.transmitSub = null;
    }
    if (this.pollSub) {
      this.pollSub.unsubscribe();
      this.pollSub = null;
    }
    if (this.activeChannel) {
      this.transmit.unsubscribe(this.activeChannel);
      this.activeChannel = null;
    }
    this.notifications.set([]);
    this.unreadCount.set(0);
  }

  refresh(callback?: () => void) {
    this.api.index(1, 20).subscribe({
      next: result => {
        this.notifications.set(Array.isArray(result.data) ? result.data : []);
        if (callback) callback();
      },
      error: err => {
        this.messageService.add({
          severity: 'error',
          summary: 'Notifications Unavailable',
          detail: err.error?.message || 'Unable to load your notifications right now.',
        });
      },
    });
    this.api.getUnreadCount().subscribe({
      next: count => this.unreadCount.set(count),
    });
  }

  markAsRead(id: number) {
    this.api.markAsRead(id).subscribe({
      next: () => {
        this.notifications.update(list =>
          list.map(n => (n.id === id ? { ...n, isRead: true } : n))
        );
        this.unreadCount.update(n => Math.max(0, n - 1));
      },
      error: err => {
        this.messageService.add({
          severity: 'error',
          summary: 'Notification Update Failed',
          detail: err.error?.message || 'Unable to mark the notification as read.',
        });
      },
    });
  }

  markAllAsRead() {
    this.api.markAllAsRead().subscribe({
      next: () => {
        this.notifications.update(list => list.map(n => ({ ...n, isRead: true })));
        this.unreadCount.set(0);
      },
      error: err => {
        this.messageService.add({
          severity: 'error',
          summary: 'Notification Update Failed',
          detail: err.error?.message || 'Unable to mark all notifications as read.',
        });
      },
    });
  }

  remove(id: number) {
    this.api.destroy(id).subscribe({
      next: () => {
        const wasUnread = this.notifications().find(n => n.id === id)?.isRead === false;
        this.notifications.update(list => list.filter(n => n.id !== id));
        if (wasUnread) this.unreadCount.update(n => Math.max(0, n - 1));
        this.messageService.add({
          severity: 'success',
          summary: 'Notification Removed',
          detail: 'The notification was removed successfully.',
        });
      },
      error: err => {
        this.messageService.add({
          severity: 'error',
          summary: 'Notification Removal Failed',
          detail: err.error?.message || 'Unable to remove the notification right now.',
        });
      },
    });
  }

  ngOnDestroy() {
    this.teardown();
  }
}
