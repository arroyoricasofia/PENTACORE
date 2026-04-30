import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { OrdersTransactionHistoryPage } from './orders-transaction-history-page';

describe('OrdersTransactionHistoryPage', () => {
  let component: OrdersTransactionHistoryPage;
  let fixture: ComponentFixture<OrdersTransactionHistoryPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersTransactionHistoryPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(OrdersTransactionHistoryPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
