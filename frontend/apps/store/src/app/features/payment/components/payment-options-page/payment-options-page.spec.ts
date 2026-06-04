import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { PaymentOptionsPage } from './payment-options-page';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('PaymentOptionsPage', () => {
  let component: PaymentOptionsPage;
  let fixture: ComponentFixture<PaymentOptionsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentOptionsPage],
      providers: [MessageService, ConfirmationService, provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentOptionsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
