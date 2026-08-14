import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PaymentApproval, Meta, PaymentApprovalType, PaymentChannel, PaymentDestination } from '@pentacore/models';

export interface TransactionsListResponse {
  data: PaymentApproval[];
  meta: Meta;
}

@Injectable({
  providedIn: 'root',
})
export class TransactionsApiService {
  private http = inject(HttpClient);
  private baseUrl = 'payment-approvals';

  getTransactions(params?: {
    page?: number;
    pageSize?: number;
    targetType?: string;
    status?: string;
  }): Observable<TransactionsListResponse> {
    const queryParams: Record<string, string | number> = {};
    if (params?.page) queryParams['page'] = params.page;
    if (params?.pageSize) queryParams['pageSize'] = params.pageSize;
    if (params?.targetType) queryParams['targetType'] = params.targetType;
    if (params?.status) queryParams['status'] = params.status;

    return this.http.get<TransactionsListResponse>(this.baseUrl, {
      params: queryParams,
    });
  }

  getTransaction(id: string): Observable<PaymentApproval> {
    return this.http.get<PaymentApproval>(`${this.baseUrl}/${id}`);
  }

  submitProof(
    targetType: PaymentApprovalType | string,
    targetId: string,
    proofImage: File,
    paymentChannel?: PaymentChannel | string,
    paymentDestination?: PaymentDestination | string,
    amount?: number,
    approvalId?: string
  ): Observable<unknown> {
    const formData = new FormData();
    formData.append('proofImage', proofImage);
    if (paymentChannel) {
      formData.append('paymentChannel', paymentChannel);
    }
    if (paymentDestination) {
      formData.append('paymentDestination', paymentDestination);
    }
    if (amount) {
      formData.append('amount', amount.toString());
    }

    if (approvalId) {
      return this.http.post(`${this.baseUrl}/${approvalId}/resubmit`, formData);
    }

    if (targetType === PaymentApprovalType.WALLET_CASH_IN) {
      return this.http.post('wallet/topup', formData);
    }
    if (targetType === PaymentApprovalType.QUOTATION_PAYMENT) {
      return this.http.post(`quotations/${targetId}/confirm`, formData);
    }
    return this.http.post(`customer-orders/${targetId}/submit-payment-proof`, formData);
  }
}
