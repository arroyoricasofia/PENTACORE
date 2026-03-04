import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  ConfirmTransferOrderRequest,
  TransferOrderCreateRequest,
} from '@pentacore/validators';
import { TransferOrder } from '@pentacore/models';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class TransferOrderApiService {
  private http = inject(HttpClient);
  private base = 'transfer-orders';

  create(dto: TransferOrderCreateRequest): Observable<TransferOrder> {
    return this.http.post<TransferOrder>(this.base, dto);
  }

  updateSourceWarehouse(id: string, warehouseId: string): Observable<TransferOrder> {
    return this.http.patch<TransferOrder>(`${this.base}/${id}`, { warehouseId });
  }

  confirm(id: string, dto: ConfirmTransferOrderRequest): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/confirm`, dto);
  }
}
