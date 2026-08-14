import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { ConfirmationService } from 'primeng/api';
import { EditAccountsPage } from './edit-accounts-page';
import { AccountsApiService } from '../../services/accounts-api';
import { RolesApiService } from '../../../roles/services/roles-api';
import { AuthService } from '../../../../core/services/auth-service';
import { UserType } from '@pentacore/models';

describe('EditAccountsPage', () => {
  let component: EditAccountsPage;
  let fixture: ComponentFixture<EditAccountsPage>;

  const accountsApiMock = {
    get: () =>
      of({ id: '123', email: 'test@example.com', firstName: 'John', lastName: 'Doe', roles: [] }),
    getTemporaryRoles: () => of({ data: [], meta: { total: 0 } }),
    assignTemporaryRole: () => of({}),
    revokeTemporaryRole: () => of({}),
  };

  const rolesApiMock = {
    getAll: () => of([]),
  };

  const authServiceMock = {
    hasRole: () => true,
    hasPermission: () => true,
    currentUser: () => ({ id: '1', userType: UserType.SYSTEM_ADMIN }),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditAccountsPage],
      providers: [
        provideRouter([]),
        ConfirmationService,
        { provide: AccountsApiService, useValue: accountsApiMock },
        { provide: RolesApiService, useValue: rolesApiMock },
        { provide: AuthService, useValue: authServiceMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: () => '123',
              },
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EditAccountsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
