import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs';
import type { Meta } from '@pentacore/models';
import { NotificationDto } from '@pentacore/models';

interface UnreadCountResponse {
  data?: { count?: number };
  count?: number;
}

@Injectable({ providedIn: 'root' })
export class NotificationsApiService {
  private http = inject(HttpClient);
  private base = 'notifications';

  index(page = 1, pageSize = 20, unread = false) {
    const params: Record<string, string | number | boolean> = { page, page_size: pageSize };
    if (unread) {
      params['unread'] = true;
    }

    return this.http.get<{ meta: Meta; data: NotificationDto[] }>(this.base, { params });
  }

  getUnreadCount() {
    return this.http.get<UnreadCountResponse>(`${this.base}/unread-count`).pipe(
      map(r => {
        return r?.data?.count ?? r?.count ?? 0;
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
