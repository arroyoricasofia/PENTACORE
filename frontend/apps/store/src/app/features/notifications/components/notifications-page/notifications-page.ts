import { Component, inject, OnInit, signal, PLATFORM_ID } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DividerModule } from 'primeng/divider';
import { DatePipe, isPlatformBrowser } from '@angular/common';
import { NotificationsApiService } from '../../services/notifications-api.service';
import { NotificationDto } from '@pentacore/models';
import { NotificationsStateService } from '../../services/notifications-state.service';
import { finalize } from 'rxjs';
import type { Meta } from '@pentacore/models';
import { MessageService } from 'primeng/api';

@Component({
  selector: 'app-notifications-page',
  imports: [ButtonModule, DividerModule, DatePipe],
  templateUrl: './notifications-page.html',
  styleUrl: './notifications-page.scss',
})
export class NotificationsPage implements OnInit {
  private api = inject(NotificationsApiService);
  private state = inject(NotificationsStateService);
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);
  private messageService = inject(MessageService);

  notifications = signal<NotificationDto[]>([]);
  meta = signal<Meta | null>(null);
  loading = signal(false);
  currentPage = signal(1);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.markAllAsRead();
      this.loadPage(1);
    }
  }

  loadPage(page: number) {
    this.loading.set(true);
    this.api
      .index(page, 20)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: result => {
          const newItems = Array.isArray(result.data) ? result.data : [];
          if (page === 1) {
            this.notifications.set(newItems);
          } else {
            this.notifications.update(list => [...list, ...newItems]);
          }
          this.meta.set(result.meta ?? null);
          this.currentPage.set(page);
        },
        error: err => {
          this.messageService.add({
            severity: 'error',
            summary: 'Notifications Unavailable',
            detail: err.error?.message || 'Unable to load your notifications right now.',
          });
        },
      });
  }

  onNotificationClick(notification: NotificationDto) {
    if (!notification.isRead) {
      this.state.markAsRead(notification.id);
      this.notifications.update(list =>
        list.map(n => (n.id === notification.id ? { ...n, isRead: true } : n))
      );
    }
    if (notification.actionUrl) {
      this.router.navigateByUrl(notification.actionUrl);
    }
  }

  markAllAsRead() {
    this.state.markAllAsRead();
    this.notifications.update(list => list.map(n => ({ ...n, isRead: true })));
  }

  get hasNextPage(): boolean {
    const m = this.meta();
    return m ? this.currentPage() < m.lastPage : false;
  }

  nextPage() {
    if (this.hasNextPage) {
      this.loadPage(this.currentPage() + 1);
    }
  }

  getNotificationIcon(type: string | null): string {
    if (!type) return 'pi pi-bell notification-icon-default';

    switch (type) {
      case 'ORDER_PAYMENT_APPROVED':
      case 'ORDER_COMPLETED':
        return 'pi pi-check-circle notification-icon-success';
      case 'ORDER_PAYMENT_REJECTED':
      case 'WALLET_TOPUP_REJECTED':
      case 'REFUND_REJECTED':
        return 'pi pi-times-circle notification-icon-danger';
      case 'REFUND_COMPLETED':
      case 'REFUND_APPROVED':
        return 'pi pi-wallet notification-icon-info';
      case 'REFUND_RETURN_RECEIVED':
        return 'pi pi-undo notification-icon-info';
      case 'WALLET_TOPUP_APPROVED':
        return 'pi pi-plus-circle notification-icon-success';
      case 'ORDER_READY_PICKUP':
      case 'ORDER_PACKED':
      case 'ORDER_IN_TRANSIT':
      case 'ORDER_FOR_DELIVERY':
      case 'BACKORDER_FULFILLED':
        return 'pi pi-box notification-icon-warning';
      default:
        return 'pi pi-bell notification-icon-default';
    }
  }
}
