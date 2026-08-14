import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrdersAgentsPage } from './orders-agents-page';

describe('OrdersAgentsPage', () => {
  let component: OrdersAgentsPage;
  let fixture: ComponentFixture<OrdersAgentsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersAgentsPage],
    }).compileComponents();

    fixture = TestBed.createComponent(OrdersAgentsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
