import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  CreateCustomerOrderReleaseRequest,
  CustomerOrderReleaseIndex,
  ConfirmDeliveryRequest,
  UpdateDeliveryWhereaboutsRequest,
  CancelDeliveryTransitRequest,
  RedispatchDeliveryRequest,
} from '@pentacore/validators';
import { CustomerOrder, Delivery, Meta, ReleaseForm, User, WarehouseReleaseQueueDto } from '@pentacore/models';
import { map, Observable } from 'rxjs';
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

  getAll(
    params?: CustomerOrderReleaseIndex
  ): Observable<{ releasing: CustomerOrder[]; meta: Meta }> {
    const httpParams = createParams(params);

    return this.http
      .get<ReleasingPageResponse>(this.base, { params: httpParams })
      .pipe(map(res => ({ releasing: res.data, meta: res.meta })));
  }

  getOrderReleases(orderId: string): Observable<CustomerOrder> {
    return this.http.get<CustomerOrder>(`${this.base}/order/${orderId}`);
  }

  store(dto: CreateCustomerOrderReleaseRequest, evidence: File[] = []): Observable<ReleaseForm> {
    const formData = new FormData();
    formData.append('customerOrderId', dto.customerOrderId);
    formData.append('warehouseId', dto.warehouseId);
    formData.append('checkedBy', dto.checkedBy);
    formData.append('items', JSON.stringify(dto.items));
    if (dto.courier) {
      formData.append('courier', dto.courier);
    }
    if (dto.plateNumber || dto.plate) {
      formData.append('plateNumber', (dto.plateNumber || dto.plate)!);
    }

    if (evidence.length > 0) {
      evidence.forEach(file => formData.append('evidence', file));
    }

    return this.http.post<ReleaseForm>(this.base, formData);
  }

  downloadPdf(releaseId: string): Observable<Blob> {
    return this.http.get(`${this.base}/${releaseId}/pdf`, { responseType: 'blob' });
  }

  downloadDeliveryReceiptPdf(releaseId: string): Observable<Blob> {
    return this.http.get(`${this.base}/${releaseId}/delivery-receipt-pdf`, { responseType: 'blob' });
  }

  // Queue Management
  getQueue(warehouseId: string): Observable<WarehouseReleaseQueueDto[]> {
    return this.http.get<WarehouseReleaseQueueDto[]>(`${this.base}/queue/${warehouseId}`);
  }

  getQueueStream(warehouseId: string): Observable<WarehouseReleaseQueueDto[]> {
    return this.transmitService.subscribe<WarehouseReleaseQueueDto[]>(
      `releasing/queue/${warehouseId}`
    );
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

  getEligibleCheckers(warehouseId: string): Observable<User[]> {
    return this.http.get<User[]>(`${this.base}/warehouse/${warehouseId}/checkers`);
  }

  uploadDeliveryProof(file: File): Observable<{ url: string; fileId: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ url: string; fileId: string }>(`${this.base}/upload`, formData);
  }

  confirmDelivery(
    orderId: string,
    payload: ConfirmDeliveryRequest
  ): Observable<CustomerOrder> {
    return this.http.post<CustomerOrder>(`${this.base}/order/${orderId}/confirm-delivery`, payload);
  }

  cancelDeliveryTransit(
    deliveryId: number,
    payload: CancelDeliveryTransitRequest
  ): Observable<CustomerOrder> {
    return this.http.post<CustomerOrder>(`${this.base}/delivery/${deliveryId}/cancel-transit`, payload);
  }

  redispatchDelivery(
    deliveryId: number,
    payload?: RedispatchDeliveryRequest
  ): Observable<CustomerOrder> {
    return this.http.post<CustomerOrder>(`${this.base}/delivery/${deliveryId}/redispatch`, payload || {});
  }

  returnDeliveryToWarehouse(
    deliveryId: number
  ): Observable<CustomerOrder> {
    return this.http.post<CustomerOrder>(`${this.base}/delivery/${deliveryId}/return-to-warehouse`, {});
  }

  updateWhereabouts(
    deliveryId: number,
    payload: UpdateDeliveryWhereaboutsRequest
  ): Observable<Delivery> {
    return this.http.patch<Delivery>(`${this.base}/delivery/${deliveryId}/whereabouts`, payload);
  }
}


