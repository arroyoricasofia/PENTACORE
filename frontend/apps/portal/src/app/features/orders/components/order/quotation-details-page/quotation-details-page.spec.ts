import { ComponentFixture, TestBed } from '@angular/core/testing';

import { QuotationDetailsPage } from './quotation-details-page';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { QuotationsApiService } from '../../../services/quotations-api';
import { CustomerOrdersApiService } from '../../../services/customer-orders-api';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CustomerOrder } from '@pentacore/models';
import { of } from 'rxjs';

describe('QuotationDetailsPage', () => {
  let component: QuotationDetailsPage;
  let fixture: ComponentFixture<QuotationDetailsPage>;

  beforeEach(async () => {
    const mockActivatedRoute = {
      snapshot: {
        paramMap: {
          get: () => 'test-id',
        },
        queryParamMap: {
          get: () => null,
        },
      },
    };

    const mockQuotationsApi = {
      get: () => of({}),
      confirm: () => of({}),
    };

    const mockOrdersApi = {
      update: () => of({}),
      get: () => of({}),
    };

    await TestBed.configureTestingModule({
      imports: [QuotationDetailsPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: QuotationsApiService, useValue: mockQuotationsApi },
        { provide: CustomerOrdersApiService, useValue: mockOrdersApi },
        ConfirmationService,
        MessageService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(QuotationDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should format agentDisplayName correctly when agent is loaded vs missing', () => {
    component.order = {
      id: '1',
      agent: { firstName: 'John', lastName: 'Doe' },
    } as unknown as CustomerOrder;
    expect(component.agentDisplayName).toBe('John Doe');

    component.order = {
      id: '2',
      agent: null,
    } as unknown as CustomerOrder;
    expect(component.agentDisplayName).toBe('Office');
  });

  it('should identify customer orders vs agent quotations correctly', () => {
    // 1. Direct Checkout customer store order
    component.order = { id: '1', isDirectCheckout: true } as unknown as CustomerOrder;
    expect(component.isCustomerOrder).toBe(true);
    expect(component.isQuotation).toBe(false);
    expect(component.canCancelOrder).toBe(false);

    // 2. Cart checkout customer store order (paymentMethodType set, no agentId)
    component.order = { id: '2', paymentMethodType: 'E_WALLET', agentId: null } as unknown as CustomerOrder;
    expect(component.isCustomerOrder).toBe(true);
    expect(component.isQuotation).toBe(false);
    expect(component.canCancelOrder).toBe(false);

    // 3. Agent generated quotation (isDirectCheckout = false, paymentMethodType = null)
    component.order = { id: '3', isDirectCheckout: false, paymentMethodType: null } as unknown as CustomerOrder;
    expect(component.isCustomerOrder).toBe(false);
    expect(component.isQuotation).toBe(true);
  });
});
