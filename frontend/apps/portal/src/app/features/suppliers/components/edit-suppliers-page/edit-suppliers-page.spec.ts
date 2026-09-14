import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';

import { EditSuppliersPage } from './edit-suppliers-page';
import { SupplierApiService } from '../../services/supplier-api';
import { AddressApiService } from '../../../../shared/services/address-api';
import { AuthService } from '../../../../core/services/auth-service';
import { ConfirmationService } from 'primeng/api';
import { PurchaseOrderType } from '@pentacore/models';
import { vi } from 'vitest';

describe('EditSuppliersPage', () => {
  let component: EditSuppliersPage;
  let fixture: ComponentFixture<EditSuppliersPage>;
  let router: Router;

  const supplierApiMock = {
    get: vi.fn().mockReturnValue(
      of({
        id: 'supp-1',
        name: 'Acme Supplies',
        email: 'supplier@acme.ph',
        phoneNumber: '+63 912 345 6789',
        purchaseType: PurchaseOrderType.BACKORDER,
        address: {
          country: { name: 'Philippines' },
          province: 'Metro Manila',
          cityMunicipality: 'Quezon City',
          addressLine: '123 Test St',
        },
      })
    ),
    update: vi.fn().mockReturnValue(of({})),
  };

  const addressApiMock = {
    getCountries: () => of([]),
    getProvinces: () => of([]),
    getCitiesMunicipalities: () => of([]),
  };

  const authServiceMock = {
    currentUser: () => ({ id: 'user-1' }),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditSuppliersPage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ supplier_id: 'supp-1' }),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: SupplierApiService, useValue: supplierApiMock },
        { provide: AddressApiService, useValue: addressApiMock },
        { provide: AuthService, useValue: authServiceMock },
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EditSuppliersPage);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  it('should create and load supplier data', () => {
    expect(component).toBeTruthy();
    expect(component.supplierName).toBe('Acme Supplies');
    expect(component.supplierForm.get('name')?.value).toBe('Acme Supplies');
    expect(component.supplierForm.get('type')?.value).toBe(PurchaseOrderType.BACKORDER);
    expect(component.supplierForm.get('email')?.value).toBe('supplier@acme.ph');
    expect(component.supplierForm.get('phone')?.value).toBe('+63 912 345 6789');
    expect(component.supplierForm.get('address.city')?.value).toBe('Quezon City');
  });

  it('should require at least one contact method (email or phone)', () => {
    component.supplierForm.patchValue({ email: '', phone: '' });
    expect(component.supplierForm.hasError('atLeastOneContactRequired')).toBe(true);

    component.supplierForm.patchValue({ email: 'valid@example.com' });
    expect(component.supplierForm.hasError('atLeastOneContactRequired')).toBe(false);
  });

  it('should validate international phone numbers and reject invalid formats', () => {
    const phoneControl = component.supplierForm.get('phone')!;

    phoneControl.setValue('+1 (415) 555-2671');
    expect(phoneControl.valid).toBe(true);

    phoneControl.setValue('+44 7911 123456');
    expect(phoneControl.valid).toBe(true);

    phoneControl.setValue('09171234567');
    expect(phoneControl.valid).toBe(true);

    phoneControl.setValue('12345');
    expect(phoneControl.valid).toBe(false);
    expect(phoneControl.hasError('invalidPhone')).toBe(true);
    phoneControl.markAsTouched();
    expect(component.isPhoneInvalid()).toBe(true);

    phoneControl.setValue('phone123');
    expect(phoneControl.valid).toBe(false);

    phoneControl.setValue('00000000000');
    expect(phoneControl.valid).toBe(false);
  });

  it('should conditionally require city and addressLine if province is entered', () => {
    component.supplierForm.get('address')?.patchValue({
      country: 'Philippines',
      province: 'Cavite',
      city: '',
      addressLine: '',
    });
    expect(component.supplierForm.get('address')?.hasError('cityRequired')).toBe(true);
    expect(component.supplierForm.get('address')?.hasError('addressLineRequired')).toBe(true);

    component.supplierForm.get('address')?.patchValue({
      city: 'Bacoor',
      addressLine: 'Block 1 Lot 2',
    });
    expect(component.supplierForm.get('address')?.valid).toBe(true);
  });

  it('should navigate back to supplier details on successful submit', () => {
    const navigateSpy = vi.spyOn(router, 'navigate');
    component.onSubmit();
    expect(supplierApiMock.update).toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/suppliers', 'supp-1'], {
      queryParams: { toast: 'updated' },
    });
  });

  it('should navigate back to supplier details on cancel when form is pristine', () => {
    const navigateSpy = vi.spyOn(router, 'navigate');
    component.supplierForm.markAsPristine();
    component.onCancel();
    expect(navigateSpy).toHaveBeenCalledWith(['/suppliers', 'supp-1']);
  });
});
