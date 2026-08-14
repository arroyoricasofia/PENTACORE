import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { User } from '@pentacore/models';
import { vi } from 'vitest';
import { AddressDetailsPage } from './address-details-page';
import { AuthService } from '../../../../core/services/auth-service';
import { UserApi } from '../../../user/services/user-api/user-api';
import { AddressApiService } from '../../../../shared/services/address-api';

describe('AddressDetailsPage', () => {
  let component: AddressDetailsPage;
  let fixture: ComponentFixture<AddressDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddressDetailsPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
        ConfirmationService,
        Title,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) => (key === 'id' ? 'addr-123' : null),
              },
            },
          },
        },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal<User | null>({
              id: 'user-123',
              firstName: 'Juan',
              lastName: 'Dela Cruz',
              customerProfile: {
                defaultShippingAddressId: 'addr-123',
                defaultBillingAddressId: 'addr-123',
              },
            } as unknown as User),
            checkAuth: vi.fn().mockReturnValue(of(null)),
          },
        },
        {
          provide: UserApi,
          useValue: {
            getAddresses: vi.fn().mockReturnValue(
              of([
                {
                  id: 'addr-123',
                  addressLine: '123 Main St',
                  cityMunicipality: 'Pasig City',
                  province: 'Metro Manila',
                },
              ])
            ),
            updateAddress: vi.fn().mockReturnValue(of({ id: 'addr-123' })),
            deleteAddress: vi.fn().mockReturnValue(of({ message: 'Deleted' })),
            setDefaultShippingAddress: vi.fn().mockReturnValue(of({})),
            setDefaultBillingAddress: vi.fn().mockReturnValue(of({})),
          },
        },
        {
          provide: AddressApiService,
          useValue: {
            getProvinces: vi.fn().mockReturnValue(of([])),
            getCitiesMunicipalities: vi.fn().mockReturnValue(of([])),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AddressDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
