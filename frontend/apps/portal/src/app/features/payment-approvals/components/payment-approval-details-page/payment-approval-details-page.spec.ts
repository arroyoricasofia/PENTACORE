import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { PaymentApprovalsApiService } from '../../services/payment-approvals.api';
import { PaymentApprovalDetailsPage } from './payment-approval-details-page';

describe('PaymentApprovalDetailsPage', () => {
  let component: PaymentApprovalDetailsPage;
  let fixture: ComponentFixture<PaymentApprovalDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentApprovalDetailsPage],
      providers: [
        provideRouter([]),
        {
          provide: PaymentApprovalsApiService,
          useValue: {
            getAll: () => of({ data: [], meta: {} }),
            decide: () => of({ data: {} }),
          },
        },
      ],
    }).compileComponents();


    fixture = TestBed.createComponent(PaymentApprovalDetailsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
