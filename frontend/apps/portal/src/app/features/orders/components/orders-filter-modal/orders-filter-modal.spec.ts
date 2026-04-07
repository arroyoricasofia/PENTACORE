import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrdersFilterModal } from './orders-filter-modal';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';

describe('OrdersFilterModal', () => {
  let component: OrdersFilterModal;
  let fixture: ComponentFixture<OrdersFilterModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersFilterModal],
      providers: [provideRouter([]), provideAnimationsAsync('noop')],
    }).compileComponents();

    fixture = TestBed.createComponent(OrdersFilterModal);
    component = fixture.componentInstance;
  });

  it('should create', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    expect(component).toBeTruthy();
  });
});
