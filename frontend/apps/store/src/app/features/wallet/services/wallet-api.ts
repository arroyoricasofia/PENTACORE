import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { PaymentChannel, PaymentDestination } from '@pentacore/models';

export interface WalletTransaction {
  id: string;
  type: string;
  amount?: number;
  approvedAmount?: number;
  requestedAmount?: number;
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
      totalCount?: number;
    };
  };
}

export interface TopUpResponse {
  id?: string;
  approvalId?: string;
  referenceId?: string;
  amount?: number;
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
    proofImage: File,
    paymentChannel?: PaymentChannel,
    paymentDestination?: PaymentDestination
  ): Observable<TopUpResponse> {
    const formData = new FormData();
    formData.append('amount', amount.toString());
    formData.append('proofImage', proofImage);
    if (paymentChannel) {
      formData.append('paymentChannel', paymentChannel);
    }
    if (paymentDestination) {
      formData.append('paymentDestination', paymentDestination);
    }

    return this.http.post<TopUpResponse>(`${this.baseUrl}/topup`, formData);
  }
}
