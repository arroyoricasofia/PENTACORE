import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { MessageService, ConfirmationService } from 'primeng/api';
import { OrdersApiService } from '../../services/orders-api.service';
import { OrdersPage } from './orders-page';
import { HttpClientTestingModule } from '@angular/common/http/testing';

describe('OrdersPage', () => {
  let component: OrdersPage;
  let fixture: ComponentFixture<OrdersPage>;

  const mockRouter = {
    navigate: vi.fn(),
  };

  const mockOrdersApiService = {
    getOrders: vi.fn().mockReturnValue(of([])),
    updateOrderStatus: vi.fn().mockReturnValue(of({})),
  };

  const mockMessageService = {
    add: vi.fn(),
  };

  const mockConfirmationService = {
    confirm: vi.fn(),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersPage, HttpClientTestingModule],
      providers: [
        provideRouter([]),
        { provide: Router, useValue: mockRouter },
        { provide: OrdersApiService, useValue: mockOrdersApiService },
        { provide: MessageService, useValue: mockMessageService },
        { provide: ConfirmationService, useValue: mockConfirmationService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OrdersPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
