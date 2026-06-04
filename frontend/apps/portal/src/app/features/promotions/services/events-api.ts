import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CreateEventRequest, UpdateEventRequest, PageRequest } from '@pentacore/validators';
import { Meta, PromotionStatus, Coupon } from '@pentacore/models';
import { map, Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

export interface EventRecord {
  id: string;
  name: string;
  promotionStart: string;
  promotionEnd: string;
  eventStart: string;
  eventEnd: string;
  promotionPeriod?: string;
  actualEventPeriod?: string;
  status: PromotionStatus;
  bannerUrls: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  coupons?: Coupon[];
}

interface EventPageResponse {
  meta: Meta;
  data: EventRecord[];
}

@Injectable({
  providedIn: 'root',
})
export class EventsApiService {
  private http = inject(HttpClient);
  private base = 'events';

  getAll(params?: PageRequest): Observable<{ events: EventRecord[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<EventPageResponse>(this.base, { params: httpParams })
      .pipe(map(res => ({ events: res.data, meta: res.meta })));
  }

  getByStatus(
    status: PromotionStatus,
    params?: PageRequest
  ): Observable<{ events: EventRecord[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<EventPageResponse>(`${this.base}/status/${status}`, { params: httpParams })
      .pipe(map(res => ({ events: res.data, meta: res.meta })));
  }

  get(id: string): Observable<EventRecord> {
    return this.http.get<EventRecord>(`${this.base}/${id}`);
  }

  create(dto: CreateEventRequest): Observable<EventRecord> {
    return this.http.post<EventRecord>(this.base, dto);
  }

  update(id: string, dto: UpdateEventRequest): Observable<EventRecord> {
    return this.http.patch<EventRecord>(`${this.base}/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  toggleStatus(id: string): Observable<EventRecord> {
    return this.http.patch<EventRecord>(`${this.base}/${id}/toggle-status`, {});
  }
}
