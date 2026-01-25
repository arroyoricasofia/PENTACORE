import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrdersRequestReturnPage } from './orders-request-return-page';

describe('OrdersRequestReturnPage', () => {
  let component: OrdersRequestReturnPage;
  let fixture: ComponentFixture<OrdersRequestReturnPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersRequestReturnPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(OrdersRequestReturnPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
