import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { OrderFailurePopup } from './order-failure-popup';

describe('OrderFailurePopup', () => {
  let component: OrderFailurePopup;
  let fixture: ComponentFixture<OrderFailurePopup>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderFailurePopup],
      providers: [provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(OrderFailurePopup);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
