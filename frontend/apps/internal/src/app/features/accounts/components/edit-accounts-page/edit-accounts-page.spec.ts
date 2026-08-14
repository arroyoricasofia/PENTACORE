import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';

import { EditAccountsPage } from './edit-accounts-page';
import { AccountsApiService } from '../../services/accounts-api';
import { RolesApiService } from '../../../roles/services/roles-api';
import { AuthService } from '../../../../core/services/auth-service';

describe('EditAccountsPage', () => {
  let component: EditAccountsPage;
  let fixture: ComponentFixture<EditAccountsPage>;

  const accountsApiMock = {
    get: () => of({ id: '1', firstName: 'John', lastName: 'Doe', email: 'john@example.com', roles: [], isActive: true }),
    getTemporaryRoles: () => of({ data: [], meta: { total: 0 } }),
    updateAccount: () => of(null),
    setInactive: () => of(null),
    setActive: () => of(null),
    resetPassword: () => of({ password: 'temp123' }),
    updateRole: () => of(null),
    assignTemporaryRole: () => of({ role: { roleName: 'Manager' } }),
    revokeTemporaryRole: () => of(null),
  };

  const rolesApiMock = {
    getAll: () => of([]),
  };

  const authServiceMock = {
    hasPermission: () => false,
    currentUser: () => null,
  };

  beforeEach(async () => {
    // Mock ResizeObserver which is used by PrimeNG components
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).ResizeObserver = class ResizeObserver {
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      observe() {}
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      unobserve() {}
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      disconnect() {}
    };

    await TestBed.configureTestingModule({
      imports: [EditAccountsPage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ account_id: '1' }),
            },
          },
        },
        { provide: AccountsApiService, useValue: accountsApiMock },
        { provide: RolesApiService, useValue: rolesApiMock },
        { provide: AuthService, useValue: authServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EditAccountsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});