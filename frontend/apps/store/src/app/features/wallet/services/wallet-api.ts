import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PaymentMethodType } from '@pentacore/models';

export interface WalletTransaction {
  id: string;
  type: string;
  amount: number;
  balanceAfter: number;
  description: string | null;
  referenceId: string | null;
  createdAt: string;
}

export interface WalletPendingTopUp {
  id: string;
  amount: number;
  status: string;
  createdAt: string;
}

export interface WalletIndexResponse {
  balance: number;
  pendingTopUps?: WalletPendingTopUp[];
  transactions: {
    data: WalletTransaction[];
    meta: {
      total: number;
      perPage: number;
      currentPage: number;
      lastPage: number;
    };
  };
}

export interface TopUpResponse {
  id: string;
  status: string;
  actions?: {
    url: string;
    urlType: string;
    method: string;
  }[];
  [key: string]: unknown;
}

@Injectable({
  providedIn: 'root',
})
export class WalletApiService {
  private http = inject(HttpClient);
  private baseUrl = 'wallet';

  getWallet(page = 1, pageSize = 10): Observable<WalletIndexResponse> {
    return this.http.get<WalletIndexResponse>(this.baseUrl, {
      params: { page, pageSize },
    });
  }

  topUp(
    amount: number,
    paymentMethodType?: PaymentMethodType,
    channelCode?: string,
    customerPaymentMethodId?: number
  ): Observable<TopUpResponse> {
    const payload: Record<string, unknown> = { amount };
    if (paymentMethodType) payload['paymentMethodType'] = paymentMethodType;
    if (channelCode) payload['channelCode'] = channelCode;
    if (customerPaymentMethodId) payload['customerPaymentMethodId'] = customerPaymentMethodId;

    return this.http.post<TopUpResponse>(`${this.baseUrl}/topup`, payload);
  }
}
