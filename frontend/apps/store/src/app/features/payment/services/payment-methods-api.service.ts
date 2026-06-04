import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { CustomerPaymentMethodDto } from '@pentacore/models';

export interface LinkPaymentMethodRequest {
  type: 'EWALLET' | 'DIRECT_DEBIT';
  channelCode: string;
}

export interface AuthPaymentMethodRequest {
  authCode: string;
}

export interface RawPaymentMethod {
  id?: string | number;
  userId?: string;
  user_id?: string;
  xenditCustomerId?: string;
  xendit_customer_id?: string;
  xenditPaymentMethodId?: string;
  xendit_payment_method_id?: string;
  type?: unknown;
  channelCode?: string | null;
  channel_code?: string | null;
  displayName?: string;
  display_name?: string;
  maskedAccount?: string | null;
  masked_account?: string | null;
  status?: string;
  isDefault?: boolean;
  is_default?: boolean;
  actions?: Record<string, unknown>[] | null;
  activatedAt?: string | null;
  activated_at?: string | null;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
  message?: string;
}

export const mapPaymentMethod = (
  raw: RawPaymentMethod | null | undefined
): CustomerPaymentMethodDto => {
  if (!raw) return null as unknown as CustomerPaymentMethodDto;
  return {
    id: Number(raw.id),
    userId: String(raw.userId || raw.user_id || ''),
    xenditCustomerId: String(raw.xenditCustomerId || raw.xendit_customer_id || ''),
    xenditPaymentMethodId: String(raw.xenditPaymentMethodId || raw.xendit_payment_method_id || ''),
    type: raw.type as CustomerPaymentMethodDto['type'],
    channelCode: (raw.channelCode || raw.channel_code || null) as string | null,
    displayName: String(raw.displayName || raw.display_name || 'Payment Method'),
    maskedAccount: (raw.maskedAccount || raw.masked_account || null) as string | null,
    status: String(raw.status || 'PENDING'),
    isDefault: Boolean(raw.isDefault ?? raw.is_default ?? false),
    actions: (raw.actions || null) as Record<string, unknown>[] | null,
    activatedAt: (raw.activatedAt || raw.activated_at || null) as string | null,
    createdAt: String(raw.createdAt || raw.created_at || ''),
    updatedAt: String(raw.updatedAt || raw.updated_at || ''),
  };
};

@Injectable({ providedIn: 'root' })
export class PaymentMethodsApiService {
  private http = inject(HttpClient);
  index(): Observable<{ data: CustomerPaymentMethodDto[] }> {
    return this.http.get<RawPaymentMethod[]>('customer-payment-methods').pipe(
      map(res => ({
        data: (res ?? []).map(mapPaymentMethod),
      }))
    );
  }

  create(
    payload: LinkPaymentMethodRequest
  ): Observable<{ data: CustomerPaymentMethodDto; message: string }> {
    return this.http.post<RawPaymentMethod>('customer-payment-methods', payload).pipe(
      map(res => ({
        data: mapPaymentMethod(res),
        message: 'Payment method linking started',
      }))
    );
  }

  auth(
    id: number,
    payload: AuthPaymentMethodRequest
  ): Observable<{ data: CustomerPaymentMethodDto; message: string }> {
    return this.http.post<RawPaymentMethod>(`customer-payment-methods/${id}/auth`, payload).pipe(
      map(res => ({
        data: mapPaymentMethod(res),
        message: res.message ?? 'Authorization submitted',
      }))
    );
  }

  setDefault(id: number): Observable<{ data: CustomerPaymentMethodDto; message: string }> {
    return this.http.patch<RawPaymentMethod>(`customer-payment-methods/${id}/default`, {}).pipe(
      map(res => ({
        data: mapPaymentMethod(res),
        message: 'Default payment method updated',
      }))
    );
  }

  expire(id: number): Observable<void> {
    return this.http.delete<void>(`customer-payment-methods/${id}`);
  }
}
