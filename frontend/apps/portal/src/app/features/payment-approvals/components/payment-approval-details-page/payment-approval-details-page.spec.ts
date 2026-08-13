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
});
