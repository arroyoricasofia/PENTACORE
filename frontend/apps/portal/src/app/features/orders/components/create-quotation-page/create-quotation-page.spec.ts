import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateQuotationPage } from './create-quotation-page';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { QuotationsApiService } from '../../services/quotations-api';
import { AuthService } from '../../../../core/services/auth-service';
import { GuestCustomersApiService } from '../../../customers/services/guest-customers-api';
import { of } from 'rxjs';
import { signal } from '@angular/core';
import { ConfirmationService } from 'primeng/api';

describe('CreateQuotationPage', () => {
  let component: CreateQuotationPage;
  let fixture: ComponentFixture<CreateQuotationPage>;

  beforeEach(async () => {
    const warehouseApiMock = {
      getAll: () => of([]),
    };
    const quotationsApiMock = {
      store: () => of({ success: true }),
    };
    const authServiceMock = {
      currentUser: signal(null),
      user: signal(null),
    };
    const guestCustomersApiMock = {
      getAll: () => of({ guestCustomers: [], meta: { total: 0 } }),
    };

    await TestBed.configureTestingModule({
      imports: [CreateQuotationPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: WarehouseApiService, useValue: warehouseApiMock },
        { provide: QuotationsApiService, useValue: quotationsApiMock },
        { provide: AuthService, useValue: authServiceMock },
        { provide: GuestCustomersApiService, useValue: guestCustomersApiMock },
        ConfirmationService,
      ],
    })
      .overrideComponent(CreateQuotationPage, {
        set: {
          template: '<div></div>',
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(CreateQuotationPage);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should initialize isSubmitting to false', () => {
    fixture.detectChanges();
    expect(component.isSubmitting()).toBe(false);
  });
});
