import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { PaymentApprovalsApiService } from '../../services/payment-approvals.api';
import { PaymentApprovalsPage } from './payment-approvals-page';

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
      ],
    }).compileComponents();


    fixture = TestBed.createComponent(PaymentApprovalsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
