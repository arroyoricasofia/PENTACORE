import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { OrdersContainerPage } from './orders-container-page';

describe('OrdersContainerPage', () => {
  let component: OrdersContainerPage;
  let fixture: ComponentFixture<OrdersContainerPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersContainerPage],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(OrdersContainerPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
