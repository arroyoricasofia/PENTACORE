import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CustomerOrder, PaymentChannel, PaymentDestination } from '@pentacore/models';
import { QuotationCreateRequest, QuotationUpdateRequest } from '@pentacore/validators';

@Injectable({
  providedIn: 'root',
})
export class QuotationsApiService {
  private http = inject(HttpClient);
  private base = 'quotations';

  store(dto: QuotationCreateRequest): Observable<{ data: CustomerOrder }> {
    return this.http.post<{ data: CustomerOrder }>(this.base, dto);
  }

  update(id: string, dto: QuotationUpdateRequest): Observable<{ data: CustomerOrder }> {
    return this.http.patch<{ data: CustomerOrder }>(`${this.base}/${id}`, dto);
  }

  destroy(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  get(id: string): Observable<{ data: CustomerOrder }> {
    return this.http.get<{ data: CustomerOrder }>(`${this.base}/${id}`);
  }

  confirm(
    id: string,
    file: File,
    paymentChannel?: PaymentChannel | string,
    paymentDestination?: PaymentDestination | string
  ): Observable<{ data: CustomerOrder }> {
    const formData = new FormData();
    formData.append('proofImage', file);
    if (paymentChannel) {
      formData.append('paymentChannel', paymentChannel);
    }
    if (paymentDestination) {
      formData.append('paymentDestination', paymentDestination);
    }
    return this.http.patch<{ data: CustomerOrder }>(`${this.base}/${id}/confirm`, formData);
  }

  downloadPdf(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/${id}/pdf`, { responseType: 'blob' });
  }

  downloadDeliveryReceiptPdf(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/${id}/invoice/pdf`, { responseType: 'blob' });
  }
}
