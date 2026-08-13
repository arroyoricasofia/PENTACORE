import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PaymentApproval, Meta } from '@pentacore/models';
import {
  PaymentApprovalsDecisionRequest,
  PaymentApprovalsIndexRequest,
} from '@pentacore/validators';
import { createParams } from '../../../shared/utils/create-params';

@Injectable({
  providedIn: 'root',
})
export class PaymentApprovalsApiService {
  private readonly http = inject(HttpClient);
  private readonly base = 'payment-approvals';

  getAll(
    params?: Partial<PaymentApprovalsIndexRequest>
  ): Observable<{ data: PaymentApproval[]; meta: Meta }> {
    return this.http.get<{ data: PaymentApproval[]; meta: Meta }>(this.base, {
      params: createParams(params ?? {}),
    });
  }

  get(id: string): Observable<PaymentApproval> {
    return this.http.get<PaymentApproval>(`${this.base}/${id}`);
  }

  decide(
    id: string,
    dto: PaymentApprovalsDecisionRequest
  ): Observable<{ message: string; data: PaymentApproval }> {
    return this.http.patch<{ message: string; data: PaymentApproval }>(
      `${this.base}/${id}/decision`,
      dto
    );
  }
}
