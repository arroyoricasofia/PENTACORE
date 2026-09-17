import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { PaymentApprovalsApiService } from '../../services/payment-approvals.api';
import { PaymentApprovalsPage } from './payment-approvals-page';
import { ConfirmationService, MessageService } from 'primeng/api';
import { PaymentApprovalStatus } from '@pentacore/models';

describe('PaymentApprovalsPage', () => {
  let component: PaymentApprovalsPage;
  let fixture: ComponentFixture<PaymentApprovalsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentApprovalsPage],
      providers: [
        provideRouter([]),
        {
          provide: PaymentApprovalsApiService,
          useValue: {
            getAll: () => of({ data: [], meta: {} }),
            decide: () => of({ data: {} }),
          },
        },
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentApprovalsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should format enum strings correctly', () => {
    expect(component.formatEnum('BANK_TRANSFER')).toBe('Bank Transfer');
    expect(component.formatEnum('CUSTOMER_ORDER_PAYMENT')).toBe('Customer Order Payment');
  });

  it('should return appropriate severity for payment approval statuses', () => {
    expect(component.statusSeverity(PaymentApprovalStatus.APPROVED)).toBe('success');
    expect(component.statusSeverity(PaymentApprovalStatus.REJECTED)).toBe('danger');
    expect(component.statusSeverity(PaymentApprovalStatus.PENDING)).toBe('warn');
    expect(component.statusSeverity(PaymentApprovalStatus.FOR_RESUBMISSION)).toBe('warn');
  });
});

