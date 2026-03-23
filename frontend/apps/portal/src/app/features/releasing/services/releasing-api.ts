import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  CreateCustomerOrderReleaseRequest,
  CustomerOrderReleaseIndex,
} from '@pentacore/validators';
import {
  CustomerOrder,
  Meta,
  ReleaseForm,
  WarehouseReleaseQueueDto,
} from '@pentacore/models';
import { map, Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';
import { environment } from '../../../../environments/environment';

interface ReleasingPageResponse {
  data: ReleaseForm[];
  meta: Meta;
}

@Injectable({
  providedIn: 'root',
})
export class ReleasingApiService {
  private http = inject(HttpClient);
  private base = 'releasing';

  getAll(params?: CustomerOrderReleaseIndex): Observable<{ releasing: ReleaseForm[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<ReleasingPageResponse>(this.base, { params: httpParams })
      .pipe(map(res => ({ releasing: res.data, meta: res.meta })));
  }

  getOrderReleases(orderId: string): Observable<CustomerOrder> {
    return this.http.get<CustomerOrder>(`${this.base}/order/${orderId}`);
  }

  store(dto: CreateCustomerOrderReleaseRequest): Observable<ReleaseForm> {
    return this.http.post<ReleaseForm>(this.base, dto);
  }

  downloadPdf(releaseId: string): Observable<Blob> {
    return this.http.get(`${this.base}/${releaseId}/pdf`, { responseType: 'blob' });
  }

  // Queue Management
  getQueueStream(warehouseId: string): Observable<WarehouseReleaseQueueDto[]> {
    return new Observable(observer => {
      const es = new EventSource(`${environment.apiUrl}/queue/stream/${warehouseId}`, { withCredentials: true })

      es.onmessage = (event) => observer.next(JSON.parse(event.data))
      es.onerror = (err) => observer.error(err)

      return () => es.close()
    })
  }

  addToQueue(orderNumber: number, warehouseId: string): Observable<void> {
    return this.http.post<void>(`${this.base}/queue/${orderNumber}/add/${warehouseId}`, {});
  }

  beginProcessing(queueId: number): Observable<void> {
    return this.http.patch<void>(`${this.base}/queue/${queueId}/begin`, {});
  }

  cancelProcessing(queueId: number): Observable<void> {
    return this.http.patch<void>(`${this.base}/queue/${queueId}/cancel-processing`, {});
  }

  cancelQueue(queueId: number): Observable<void> {
    return this.http.patch<void>(`${this.base}/queue/${queueId}/cancel`, {});
  }
}
