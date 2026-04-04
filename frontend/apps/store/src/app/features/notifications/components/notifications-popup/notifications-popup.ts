import { Component, inject, output } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DividerModule } from 'primeng/divider';
import { NotificationsStateService } from '../../services/notifications-state.service';
import { NotificationDto } from '../../services/notifications-api.service';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-notifications-popup',
  imports: [ButtonModule, DividerModule, DatePipe],
  templateUrl: './notifications-popup.html',
  styleUrl: './notifications-popup.scss',
})
export class NotificationsPopup {
  protected notifications = inject(NotificationsStateService);
  private router = inject(Router);

  closePopup = output<void>();

  get recentNotifications() {
    const list = this.notifications.notifications();
    return Array.isArray(list) ? list.slice(0, 5) : [];
  }

  onNotificationClick(notification: NotificationDto) {
    if (!notification.isRead) {
      this.notifications.markAsRead(notification.id);
    }
    if (notification.actionUrl) {
      this.closePopup.emit();
      this.router.navigateByUrl(notification.actionUrl);
    }
  }

  viewAll() {
    this.closePopup.emit();
    this.router.navigate(['/notifications']);
  }
}
