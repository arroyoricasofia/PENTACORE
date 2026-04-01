import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateQuotationPage } from './create-quotation-page';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { QuotationsApiService } from '../../services/quotations-api';
import { AuthService } from '../../../../core/services/auth-service';
import { GuestCustomersApiService } from '../../../customers/services/guest-customers-api';
import { of } from 'rxjs';
import { signal } from '@angular/core';

describe('CreateQuotationPage', () => {
  let component: CreateQuotationPage;
  let fixture: ComponentFixture<CreateQuotationPage>;

  beforeEach(async () => {
    const warehouseApiMock = {
      getAll: () => of([])
    };
    const quotationsApiMock = {
      store: () => of({ success: true })
    };
    const authServiceMock = {
      currentUser: signal(null),
      user: signal(null)
    };
    const guestCustomersApiMock = {
      getAll: () => of({ guestCustomers: [], meta: { total: 0 } })
    };

    await TestBed.configureTestingModule({
      imports: [CreateQuotationPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: WarehouseApiService, useValue: warehouseApiMock },
        { provide: QuotationsApiService, useValue: quotationsApiMock },
        { provide: AuthService, useValue: authServiceMock },
        { provide: GuestCustomersApiService, useValue: guestCustomersApiMock },
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CreateQuotationPage);
    component = fixture.componentInstance;
  });

  it('should create', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    expect(component).toBeTruthy();
  });
});
