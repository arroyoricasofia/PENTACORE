import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PaymentApprovalStatus, PaymentApprovalType, Meta } from '@pentacore/models';
import {
  PaymentApprovalsDecisionRequest,
  PaymentApprovalsIndexRequest,
} from '@pentacore/validators';
import { createParams } from '../../../shared/utils/create-params';

export interface PaymentApprovalRecord {
  id: string;
  targetType: PaymentApprovalType;
  targetId: string;
  status: PaymentApprovalStatus;
  requestedByUserId: string | null;
  decidedByUserId: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  requestedBy: { firstName: string; lastName: string } | null;
  decidedBy: { firstName: string; lastName: string } | null;
}


@Injectable({
  providedIn: 'root',
})
export class PaymentApprovalsApiService {
  private readonly http = inject(HttpClient);
  private readonly base = 'payment-approvals';

  getAll(
	params?: Partial<PaymentApprovalsIndexRequest>
  ): Observable<{ data: PaymentApprovalRecord[]; meta: Meta }> {
	return this.http.get<{ data: PaymentApprovalRecord[]; meta: Meta }>(this.base, {
	  params: createParams(params ?? {}),
	});
  }

  decide(
	id: string,
	dto: PaymentApprovalsDecisionRequest
  ): Observable<{ data: PaymentApprovalRecord }> {
	return this.http.patch<{ data: PaymentApprovalRecord }>(`${this.base}/${id}/decision`, dto);
  }
}


