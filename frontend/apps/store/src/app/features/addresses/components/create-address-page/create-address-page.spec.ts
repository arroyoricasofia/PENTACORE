import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { User } from '@pentacore/models';
import { vi } from 'vitest';
import { CreateAddressPage } from './create-address-page';
import { AuthService } from '../../../../core/services/auth-service';
import { UserApi } from '../../../user/services/user-api/user-api';
import { AddressApiService } from '../../../../shared/services/address-api';

describe('CreateAddressPage', () => {
  let component: CreateAddressPage;
  let fixture: ComponentFixture<CreateAddressPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateAddressPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
        Title,
        {
          provide: AuthService,
          useValue: {
            currentUser: signal<User | null>({
              id: 'user-123',
              firstName: 'Juan',
              lastName: 'Dela Cruz',
            } as unknown as User),
            checkAuth: vi.fn().mockReturnValue(of(null)),
          },
        },
        {
          provide: UserApi,
          useValue: {
            storeAddress: vi.fn().mockReturnValue(of({ id: 'addr-1' })),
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

    fixture = TestBed.createComponent(CreateAddressPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
