import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { MessageService, ConfirmationService } from 'primeng/api';
import { OrdersApiService } from '../../services/orders-api.service';
import { OrdersDetailsPage } from './orders-details-page';
import { HttpClientTestingModule } from '@angular/common/http/testing';

describe('OrdersDetailsPage', () => {
  let component: OrdersDetailsPage;
  let fixture: ComponentFixture<OrdersDetailsPage>;

  const mockActivatedRoute = {
    params: of({ order_id: '123' }),
    snapshot: {
      params: { order_id: '123' },
      queryParams: {},
    },
  };

  const mockRouter = {
    navigate: vi.fn(),
  };

  const mockOrdersApiService = {
    getOrder: vi.fn().mockReturnValue(of({})),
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
      imports: [OrdersDetailsPage, HttpClientTestingModule],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: Router, useValue: mockRouter },
        { provide: OrdersApiService, useValue: mockOrdersApiService },
        { provide: MessageService, useValue: mockMessageService },
        { provide: ConfirmationService, useValue: mockConfirmationService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OrdersDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
