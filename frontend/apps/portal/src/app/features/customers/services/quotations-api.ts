import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  QuotationCreateRequest,
  QuotationUpdateRequest,
  QuotationItemCreateRequest,
  QuotationItemUpdateRequest,
} from '@pentacore/validators';
import { Quotation, QuotationItem } from '@pentacore/models';

@Injectable({
  providedIn: 'root',
})
export class QuotationsApiService {
  private http = inject(HttpClient);
  private base = 'quotations';

  create(dto: QuotationCreateRequest): Observable<{ data: Quotation }> {
    return this.http.post<{ data: Quotation }>(this.base, dto);
  }

  update(id: string, dto: QuotationUpdateRequest): Observable<{ data: Quotation }> {
    return this.http.patch<{ data: Quotation }>(`${this.base}/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  confirm(id: string, file: File): Observable<{ data: Quotation }> {
    const formData = new FormData();
    formData.append('proofImage', file);
    return this.http.patch<{ data: Quotation }>(`${this.base}/${id}/confirm`, formData);
  }

  // Quotation Items (nested resource)

  addItem(
    quotationId: string,
    dto: QuotationItemCreateRequest
  ): Observable<{ data: QuotationItem }> {
    return this.http.post<{ data: QuotationItem }>(`${this.base}/${quotationId}/items`, dto);
  }

  updateItem(
    quotationId: string,
    itemId: number,
    dto: QuotationItemUpdateRequest
  ): Observable<{ data: QuotationItem }> {
    return this.http.patch<{ data: QuotationItem }>(
      `${this.base}/${quotationId}/items/${itemId}`,
      dto
    );
  }

  deleteItem(quotationId: string, itemId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${quotationId}/items/${itemId}`);
  }
}
