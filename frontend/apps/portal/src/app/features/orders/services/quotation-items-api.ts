import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CustomerOrderItem } from '@pentacore/models';
import { QuotationItemCreateRequest, QuotationItemUpdateRequest } from '@pentacore/validators';

@Injectable({
  providedIn: 'root',
})
export class QuotationItemsApiService {
  private http = inject(HttpClient);

  private getBase(quotationId: string) {
    return `quotations/${quotationId}/items`;
  }

  store(
    quotationId: string,
    dto: QuotationItemCreateRequest
  ): Observable<{ data: CustomerOrderItem }> {
    return this.http.post<{ data: CustomerOrderItem }>(this.getBase(quotationId), dto);
  }

  update(
    quotationId: string,
    itemId: number,
    dto: QuotationItemUpdateRequest
  ): Observable<{ data: CustomerOrderItem }> {
    return this.http.patch<{ data: CustomerOrderItem }>(
      `${this.getBase(quotationId)}/${itemId}`,
      dto
    );
  }

  destroy(quotationId: string, itemId: number): Observable<void> {
    return this.http.delete<void>(`${this.getBase(quotationId)}/${itemId}`);
  }
}
