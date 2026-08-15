import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AccountsPage } from './accounts-page';

import { signal } from '@angular/core';
import { vi } from 'vitest';
import { Title } from '@angular/platform-browser';
import { AccountsStore } from '../../store/accounts.store';
import { ConfirmationService, MessageService } from 'primeng/api';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { RolesApiService } from '../../../roles/services/roles-api';
import { AuthService } from '../../../../core/services/auth-service';
import { of } from 'rxjs';

describe('AccountsPage', () => {
  let component: AccountsPage;
  let fixture: ComponentFixture<AccountsPage>;

  const accountsStoreMock = {
    accounts: signal([]),
    loading: signal(false),
    error: signal(null),
    search: signal(''),
    status: signal(null),
    role: signal([]),
    scope: signal(null),
    warehouses: signal([]),
    sortBy: signal(null),
    page: signal(1),
    pageSize: signal(20),
    apiParams: signal({ page: 1, limit: 20 }),
    totalRecords: signal(0),
    setSearch: vi.fn(),
    setStatus: vi.fn(),
    setRole: vi.fn(),
    setScope: vi.fn(),
    setWarehouses: vi.fn(),
    setSortBy: vi.fn(),
    setPage: vi.fn(),
    setPageSize: vi.fn(),
    resetFilters: vi.fn(),
    reload: vi.fn(),
    load: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
  };

  const warehouseApiMock = {
    getAll: vi.fn(() => of([])),
    getMyWarehouses: vi.fn(() => of([])),
  };

  const rolesApiMock = {
    getNames: vi.fn(() => of([])),
  };

  const authServiceMock = {
    hasPermission: vi.fn(() => false),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AccountsPage],
      providers: [
        Title,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    })
      .overrideComponent(AccountsPage, {
        set: {
          providers: [
            { provide: AccountsStore, useValue: accountsStoreMock },
            { provide: WarehouseApiService, useValue: warehouseApiMock },
            { provide: RolesApiService, useValue: rolesApiMock },
            { provide: AuthService, useValue: authServiceMock },
            ConfirmationService,
            MessageService,
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(AccountsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should handle role filter changes with valid roles array', () => {
    component.onRoleFilterChange(['admin', 'manager']);
    expect(component.selectedRoles).toEqual(['admin', 'manager']);
    expect(accountsStoreMock.setRole).toHaveBeenCalledWith(['admin', 'manager']);
  });

  it('should handle clear affordance properly when null or undefined is passed to onRoleFilterChange', () => {
    component.onRoleFilterChange(null);
    expect(component.selectedRoles).toEqual([]);
    expect(accountsStoreMock.setRole).toHaveBeenCalledWith([]);

    component.onRoleFilterChange(undefined);
    expect(component.selectedRoles).toEqual([]);
    expect(accountsStoreMock.setRole).toHaveBeenCalledWith([]);
  });

  it('should reload accounts when onRefresh is called', () => {
    component.onRefresh();
    expect(accountsStoreMock.reload).toHaveBeenCalled();
  });
});
