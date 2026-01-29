import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrdersDashboardPage } from './orders-dashboard-page';

describe('OrdersDashboardPage', () => {
  let component: OrdersDashboardPage;
  let fixture: ComponentFixture<OrdersDashboardPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersDashboardPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(OrdersDashboardPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
