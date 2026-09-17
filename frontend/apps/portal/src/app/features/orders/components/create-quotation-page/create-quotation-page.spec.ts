import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateQuotationPage } from './create-quotation-page';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { QuotationsApiService } from '../../services/quotations-api';
import { AuthService } from '../../../../core/services/auth-service';
import { GuestCustomersApiService } from '../../../customers/services/guest-customers-api';
import { CustomerProductDiscountsApiService } from '../../../customers/services/customer-product-discounts-api';
import { of } from 'rxjs';
import { signal } from '@angular/core';
import { ConfirmationService } from 'primeng/api';
import { vi } from 'vitest';
import {
  CustomerOrder,
  CustomerProductDiscountStatus,
  GuestCustomerIndexResponse,
  SupplyType,
} from '@pentacore/models';

describe('CreateQuotationPage', () => {
  let component: CreateQuotationPage;
  let fixture: ComponentFixture<CreateQuotationPage>;
  let customerProductDiscountsApiMock: {
    getDiscounts: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    const warehouseApiMock = {
      getAll: () => of([]),
    };
    const quotationsApiMock = {
      store: () => of({ data: { id: 'order-123' } } as unknown as { data: CustomerOrder }),
    };
    const authServiceMock = {
      currentUser: signal(null),
      user: signal(null),
    };
    const guestCustomersApiMock = {
      getAll: () => of({ guestCustomers: [], meta: { total: 0 } }),
      get: () => of({} as unknown),
    };
    customerProductDiscountsApiMock = {
      getDiscounts: vi.fn().mockReturnValue(
        of({
          discounts: [
            {
              id: 201,
              name: 'Discounted Item',
              sku: 'DI-201',
              defaultPrice: 1000,
              productId: 10,
              product: { id: 10, name: 'Discounted Product' },
              customerProductDiscount: {
                userId: 'cust-123',
                variationId: 201,
                price: 750,
                adjustedPrice: null,
                status: CustomerProductDiscountStatus.APPROVED,
                createdAt: null,
                updatedAt: null,
              },
            },
          ],
          meta: { total: 1 },
        })
      ),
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
        { provide: CustomerProductDiscountsApiService, useValue: customerProductDiscountsApiMock },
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

  describe('contactNo validation', () => {
    it('should validate Philippine and international phone formats', () => {
      fixture.detectChanges();
      const control = component.form.get('contactNo')!;

      control.setValue('09171234567');
      expect(control.valid).toBe(true);

      control.setValue('+639171234567');
      expect(control.valid).toBe(true);

      control.setValue('(02) 8123-4567');
      expect(control.valid).toBe(true);

      control.setValue('+1 (415) 555-2671');
      expect(control.valid).toBe(true);

      control.setValue('+44 7911 123456');
      expect(control.valid).toBe(true);
    });

    it('should reject invalid phone numbers and show error message', () => {
      fixture.detectChanges();
      const control = component.form.get('contactNo')!;
      control.markAsTouched();

      control.setValue('12345');
      expect(control.valid).toBe(false);
      expect(control.errors?.['invalidPhone']).toBe(true);
      expect(component.getError('contactNo')).toBe('Please enter a valid phone number.');

      control.setValue('phone123');
      expect(control.valid).toBe(false);

      control.setValue('00000000000');
      expect(control.valid).toBe(false);
    });
  });

  it('should load customer product discounts and update customerDiscountsMap on customer selection', () => {
    fixture.detectChanges();
    const mockGuest: GuestCustomerIndexResponse = {
      id: 'cust-123',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      contactNo: '09123456789',
    };

    component.onCustomerSelected(mockGuest);

    expect(customerProductDiscountsApiMock.getDiscounts).toHaveBeenCalledWith('cust-123', {
      page: 1,
      page_size: 1000,
    });
    expect(component.customerDiscountsMap().get(201)).toBe(750);
    expect(component.hasCustomerDiscount(201)).toBe(true);
    expect(component.hasCustomerDiscount(999)).toBe(false);
  });

  it('should immediately populate customer discounts if attached to the guest customer record', () => {
    fixture.detectChanges();
    const mockGuest: GuestCustomerIndexResponse = {
      id: 'cust-123',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      contactNo: '09123456789',
      customerProductDiscounts: [
        {
          userId: 'cust-123',
          variationId: 301,
          price: 450,
          adjustedPrice: null,
          status: CustomerProductDiscountStatus.APPROVED,
          createdAt: null,
          updatedAt: null,
        },
      ],
    };

    component.onCustomerSelected(mockGuest);

    expect(component.customerDiscountsMap().get(301)).toBe(450);
    expect(component.hasCustomerDiscount(301)).toBe(true);
  });

  it('should re-evaluate existing quotation items when customer discounts are loaded', () => {
    fixture.detectChanges();
    component.items.set([
      {
        variationId: 201,
        qty: 2,
        description: 'Discounted Item',
        unit: 'pcs',
        unitPrice: 1000,
        discountPrice: 0,
        supply: SupplyType.GOOD,
      },
    ]);

    const mockGuest: GuestCustomerIndexResponse = {
      id: 'cust-123',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      contactNo: '09123456789',
    };

    component.onCustomerSelected(mockGuest);

    expect(component.items()[0].unitPrice).toBe(750);
  });
});
