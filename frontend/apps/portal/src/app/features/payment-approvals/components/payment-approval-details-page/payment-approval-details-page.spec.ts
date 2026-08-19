import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { PaymentApprovalsApiService } from '../../services/payment-approvals.api';
import { PaymentApprovalDetailsPage } from './payment-approval-details-page';
import { ConfirmationService, MessageService } from 'primeng/api';
import { PaymentApproval, PaymentApprovalStatus, PaymentApprovalType } from '@pentacore/models';

describe('PaymentApprovalDetailsPage', () => {
  let component: PaymentApprovalDetailsPage;
  let fixture: ComponentFixture<PaymentApprovalDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentApprovalDetailsPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        {
          provide: PaymentApprovalsApiService,
          useValue: {
            getAll: () => of({ data: [], meta: {} }),
            get: () => of({} as unknown as PaymentApproval),
            decide: () => of({ message: 'Success', data: {} as unknown as PaymentApproval }),
          },
        },
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentApprovalDetailsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should open showApproveDialog when approving WALLET_CASH_IN request', () => {
    component.approval = {
      id: 'app-1',
      targetType: PaymentApprovalType.WALLET_CASH_IN,
      amount: 1500,
      status: PaymentApprovalStatus.PENDING,
    } as unknown as PaymentApproval;

    expect(component.showApproveDialog).toBe(false);
    component.approve();
    expect(component.showApproveDialog).toBe(true);
    expect(component.approvedAmountInput).toBe(1500);
  });

  it('should identify customer order vs other approval types', () => {
    component.approval = {
      id: 'app-2',
      targetType: PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
      status: PaymentApprovalStatus.PENDING,
    } as unknown as PaymentApproval;
    expect(component.isCustomerOrder).toBe(true);

    component.approval = {
      id: 'app-3',
      targetType: PaymentApprovalType.WALLET_CASH_IN,
      status: PaymentApprovalStatus.PENDING,
    } as unknown as PaymentApproval;
    expect(component.isCustomerOrder).toBe(false);
  });

  it('should return human-readable target labels and proper router links', () => {
    // Customer order with tracking number
    component.approval = {
      id: 'app-10',
      targetType: PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
      targetId: 'uuid-ord-1',
      customerOrder: { trackingIdNumber: 42 },
    } as unknown as PaymentApproval;
    expect(component.targetDisplayLabel).toBe('Customer Order (ORD-000042)');
    expect(component.targetRouterLink).toEqual(['/orders', 'uuid-ord-1']);
    expect(component.targetIcon).toBe('pi pi-shopping-bag');

    // Customer order without tracking number
    component.approval = {
      id: 'app-11',
      targetType: PaymentApprovalType.CUSTOMER_ORDER_PAYMENT,
      targetId: 'uuid-ord-2',
    } as unknown as PaymentApproval;
    expect(component.targetDisplayLabel).toBe('Customer Order');
    expect(component.targetRouterLink).toEqual(['/orders', 'uuid-ord-2']);

    // Wallet Cash-In
    component.approval = {
      id: 'app-12',
      targetType: PaymentApprovalType.WALLET_CASH_IN,
      targetId: 'uuid-topup-1',
      requestedByUserId: 'usr-1',
    } as unknown as PaymentApproval;
    expect(component.targetDisplayLabel).toBe('E-Wallet Cash-In');
    expect(component.targetRouterLink).toEqual(['/customers', 'usr-1']);
    expect(component.targetIcon).toBe('pi pi-wallet');

    // Refund
    component.approval = {
      id: 'app-13',
      targetType: PaymentApprovalType.REFUND,
      targetId: 'uuid-ref-1',
    } as unknown as PaymentApproval;
    expect(component.targetDisplayLabel).toBe('Refund Request');
    expect(component.targetRouterLink).toEqual(['/requests/refunds', 'uuid-ref-1']);
    expect(component.targetIcon).toBe('pi pi-replay');
  });
});

