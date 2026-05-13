import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { OrderSuccessPopup } from './order-success-popup';

describe('OrderSuccessPopup', () => {
  let component: OrderSuccessPopup;
  let fixture: ComponentFixture<OrderSuccessPopup>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderSuccessPopup],
      providers: [provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(OrderSuccessPopup);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
