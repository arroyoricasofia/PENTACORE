import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OrdersRequestReturnPage } from './orders-request-return-page';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { OrdersApiService } from '../../services/orders-api.service';
import { ReturnsApiService } from '../../../returns/services/returns-api.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { ReactiveFormsModule } from '@angular/forms';

describe('OrdersRequestReturnPage', () => {
  let component: OrdersRequestReturnPage;
  let fixture: ComponentFixture<OrdersRequestReturnPage>;

  const mockOrdersApi = {
    getOrder: () => of({ id: '123', items: [], totalAmount: '100' }),
  };

  const mockReturnsApi = {
    createReturn: () => of({}),
  };

  const mockActivatedRoute = {
    paramMap: of({ get: () => '123' }),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersRequestReturnPage, ReactiveFormsModule],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
        ConfirmationService,
        { provide: OrdersApiService, useValue: mockOrdersApi },
        { provide: ReturnsApiService, useValue: mockReturnsApi },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OrdersRequestReturnPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
