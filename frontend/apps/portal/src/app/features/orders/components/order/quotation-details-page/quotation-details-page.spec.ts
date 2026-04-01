import { ComponentFixture, TestBed } from '@angular/core/testing';

import { QuotationDetailsPage } from './quotation-details-page';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { QuotationsApiService } from '../../../services/quotations-api';
import { CustomerOrdersApiService } from '../../../services/customer-orders-api';
import { ConfirmationService, MessageService } from 'primeng/api';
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
});
