import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { User } from '@pentacore/models';
import { vi } from 'vitest';
import { AddressesPage } from './addresses-page';
import { AuthService } from '../../../../core/services/auth-service';
import { UserApi } from '../../../user/services/user-api/user-api';

describe('AddressesPage', () => {
  let component: AddressesPage;
  let fixture: ComponentFixture<AddressesPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddressesPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
        ConfirmationService,
        Title,
        {
          provide: AuthService,
          useValue: {
            currentUser: signal<User | null>({
              id: 'user-123',
              firstName: 'Juan',
              lastName: 'Dela Cruz',
              customerProfile: {
                defaultShippingAddressId: 'addr-1',
                defaultBillingAddressId: 'addr-1',
              },
            } as unknown as User),
            checkAuth: vi.fn().mockReturnValue(of(null)),
          },
        },
        {
          provide: UserApi,
          useValue: {
            getAddresses: vi.fn().mockReturnValue(of([])),
            setDefaultShippingAddress: vi.fn().mockReturnValue(of({})),
            setDefaultBillingAddress: vi.fn().mockReturnValue(of({})),
            deleteAddress: vi.fn().mockReturnValue(of({ message: 'Deleted' })),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AddressesPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
