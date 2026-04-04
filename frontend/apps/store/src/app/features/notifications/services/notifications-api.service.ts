import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs';
import type { Meta } from '@pentacore/models';

export interface NotificationDto {
  id: number;
  userId: string;
  title: string;
  content: string;
  actionUrl: string | null;
  notificationType: string | null;
  isRead: boolean;
  createdAt: string;
}

interface NotificationsIndexResponse {
  data: NotificationDto[];
  meta: Meta | null;
}

interface UnreadCountResponse {
  data?: { count?: number };
  count?: number;
}

@Injectable({ providedIn: 'root' })
export class NotificationsApiService {
  private http = inject(HttpClient);
  private base = 'notifications';

  index(page = 1, pageSize = 20, unread = false) {
    return this.http
      .get<NotificationsIndexResponse>(this.base, {
        params: { page, page_size: pageSize, unread },
      })
      .pipe(
        map((r) => ({
          data: Array.isArray(r?.data) ? r.data : [],
          meta: r?.meta ?? null,
        }))
      );
  }

  getUnreadCount() {
    return this.http
      .get<UnreadCountResponse>(`${this.base}/unread-count`)
      .pipe(
        map((r) => {
          const rawCount = r?.data?.count ?? r?.count ?? 0;
          return typeof rawCount === 'number' ? rawCount : Number(rawCount) || 0;
        })
      );
  }

  markAsRead(id: number) {
    return this.http.patch(`${this.base}/${id}/read`, {});
  }

  markAllAsRead() {
    return this.http.patch(`${this.base}/read-all`, {});
  }

  destroy(id: number) {
    return this.http.delete(`${this.base}/${id}`);
  }
}
