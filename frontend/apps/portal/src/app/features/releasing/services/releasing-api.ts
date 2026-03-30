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
import { map, Observable, tap } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';
import { TransmitService } from '../../../shared/services/transmit.service';

interface ReleasingPageResponse {
  data: CustomerOrder[];
  meta: Meta;
}

@Injectable({
  providedIn: 'root',
})
export class ReleasingApiService {
  private http = inject(HttpClient);
  private transmitService = inject(TransmitService);
  private base = 'releasing';

  getAll(params?: CustomerOrderReleaseIndex): Observable<{ releasing: CustomerOrder[]; meta: Meta }> {
    const httpParams = createParams(params);
    console.log('[ReleasingApiService] GET /releasing request', {
      params,
      queryString: httpParams.toString(),
    });

    return this.http
      .get<ReleasingPageResponse>(this.base, { params: httpParams })
      .pipe(
        tap((res) => {
          console.log('[ReleasingApiService] GET /releasing response', res);
        }),
        map((res) => ({ releasing: res.data, meta: res.meta }))
      );
  }

  getOrderReleases(orderId: string): Observable<CustomerOrder> {
    return this.http.get<CustomerOrder>(`${this.base}/order/${orderId}`);
  }

  store(dto: CreateCustomerOrderReleaseRequest, images: File[] = []): Observable<ReleaseForm> {
    const formData = new FormData();
    formData.append('customerOrderId', dto.customerOrderId);
    formData.append('warehouseId', dto.warehouseId);
    formData.append('checkedBy', dto.checkedBy);
    formData.append('items', JSON.stringify(dto.items));
    
    if (images.length > 0) {
      images.forEach(file => formData.append('images', file));
    }

    return this.http.post<ReleaseForm>(this.base, formData);
  }

  downloadPdf(releaseId: string): Observable<Blob> {
    return this.http.get(`${this.base}/${releaseId}/pdf`, { responseType: 'blob' });
  }

  // Queue Management
  getQueue(warehouseId: string): Observable<WarehouseReleaseQueueDto[]> {
    return this.http.get<WarehouseReleaseQueueDto[]>(`${this.base}/queue/${warehouseId}`);
  }

  getQueueStream(warehouseId: string): Observable<WarehouseReleaseQueueDto[]> {
    return this.transmitService.subscribe<WarehouseReleaseQueueDto[]>(`releasing/queue/${warehouseId}`);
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
