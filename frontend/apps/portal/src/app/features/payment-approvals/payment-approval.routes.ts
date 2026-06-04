import { Routes } from '@angular/router';
import { PaymentApprovalsPage } from './components/payment-approvals-page/payment-approvals-page';
import { PaymentApprovalDetailsPage } from './components/payment-approval-details-page/payment-approval-details-page';

export const PAYMENT_APPROVAL_ROUTES: Routes = [
  {
    path: '',
    component: PaymentApprovalsPage,
  },
  {
    path: ':id',
    component: PaymentApprovalDetailsPage,
  },
];
