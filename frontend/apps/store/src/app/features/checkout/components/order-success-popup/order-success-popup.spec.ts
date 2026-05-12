import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrderSuccessPopup } from './order-success-popup';

describe('OrderSuccessPopup', () => {
  let component: OrderSuccessPopup;
  let fixture: ComponentFixture<OrderSuccessPopup>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderSuccessPopup],
    }).compileComponents();

    fixture = TestBed.createComponent(OrderSuccessPopup);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
