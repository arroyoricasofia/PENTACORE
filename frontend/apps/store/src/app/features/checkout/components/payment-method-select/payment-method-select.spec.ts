import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PaymentMethodSelect } from './payment-method-select';

describe('PaymentMethodSelect', () => {
  let component: PaymentMethodSelect;
  let fixture: ComponentFixture<PaymentMethodSelect>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentMethodSelect],
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentMethodSelect);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
