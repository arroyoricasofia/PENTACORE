import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AccountsPage } from './accounts-page';

import { signal } from '@angular/core';
import { vi } from 'vitest';
import { Title } from '@angular/platform-browser';
import { AccountsStore } from '../../store/accounts.store';
import { ConfirmationService, MessageService } from 'primeng/api';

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
    page: signal(1),
    pageSize: signal(20),
    apiParams: signal({ page: 1, limit: 20 }),
    totalRecords: signal(0),
    setSearch: vi.fn(),
    setStatus: vi.fn(),
    setRole: vi.fn(),
    setScope: vi.fn(),
    setWarehouses: vi.fn(),
    setPage: vi.fn(),
    setPageSize: vi.fn(),
    resetFilters: vi.fn(),
    reload: vi.fn(),
    load: vi.fn(),
    activate: vi.fn(),
    deactivate: vi.fn(),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AccountsPage],
      providers: [Title],
    })
      .overrideComponent(AccountsPage, {
        set: {
          providers: [
            { provide: AccountsStore, useValue: accountsStoreMock },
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
});
