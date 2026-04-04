import { Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DividerModule } from 'primeng/divider';
import { DatePipe } from '@angular/common';
import { NotificationsApiService, NotificationDto } from '../../services/notifications-api.service';
import { NotificationsStateService } from '../../services/notifications-state.service';
import { finalize } from 'rxjs';
import type { Meta } from '@pentacore/models';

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

  notifications = signal<NotificationDto[]>([]);
  meta = signal<Meta | null>(null);
  loading = signal(false);
  currentPage = signal(1);

  ngOnInit() {
    this.loadPage(1);
  }

  loadPage(page: number) {
    this.loading.set(true);
    this.api
      .index(page, 20)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe((result) => {
        this.notifications.set(Array.isArray(result.data) ? result.data : []);
        this.meta.set(result.meta ?? null);
        this.currentPage.set(page);
      });
  }

  onNotificationClick(notification: NotificationDto) {
    if (!notification.isRead) {
      this.state.markAsRead(notification.id);
      this.notifications.update((list) =>
        list.map((n) => (n.id === notification.id ? { ...n, isRead: true } : n))
      );
    }
    if (notification.actionUrl) {
      this.router.navigateByUrl(notification.actionUrl);
    }
  }

  markAllAsRead() {
    this.state.markAllAsRead();
    this.notifications.update((list) => list.map((n) => ({ ...n, isRead: true })));
  }

  deleteNotification(event: Event, id: number) {
    event.stopPropagation();
    this.state.remove(id);
    this.notifications.update((list) => list.filter((n) => n.id !== id));
  }

  get hasNextPage(): boolean {
    const m = this.meta();
    return m ? this.currentPage() < m.lastPage : false;
  }

  get hasPrevPage(): boolean {
    return this.currentPage() > 1;
  }

  nextPage() {
    if (this.hasNextPage) {
      this.loadPage(this.currentPage() + 1);
    }
  }

  prevPage() {
    if (this.hasPrevPage) {
      this.loadPage(this.currentPage() - 1);
    }
  }
}
