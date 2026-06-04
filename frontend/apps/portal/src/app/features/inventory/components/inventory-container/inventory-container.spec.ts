import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InventoryContainer } from './inventory-container';
import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { signal } from '@angular/core';
import { InventoryStore } from '../../store/inventory.store';
import { StockMovementStore } from '../../store/stock-movement.store';
import { AuthService } from '../../../../core/services/auth-service';
import { vi } from 'vitest';

describe('InventoryContainer', () => {
  let component: InventoryContainer;
  let fixture: ComponentFixture<InventoryContainer>;

  const warehouseApiMock = {
    getAll: () => of([]),
  };

  const inventoryStoreMock = {
    patch: vi.fn(),
    load: vi.fn(),
    loadParams: signal({}),
    warehouseId: signal(null),
    items: signal([]),
    loading: signal(false),
  };

  const movementStoreMock = {
    patch: vi.fn(),
  };

  const authServiceMock = {
    currentUser: signal(null),
    isWarehouseRestricted: signal(false),
    allowedWarehouseIds: signal([]),
    hasPermission: vi.fn(() => true),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InventoryContainer],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: of({}),
            snapshot: { queryParams: {} },
          },
        },
        { provide: WarehouseApiService, useValue: warehouseApiMock },
        { provide: AuthService, useValue: authServiceMock },
        Title,
      ],
    })
      .overrideComponent(InventoryContainer, {
        set: {
          providers: [
            { provide: InventoryStore, useValue: inventoryStoreMock },
            { provide: StockMovementStore, useValue: movementStoreMock },
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(InventoryContainer);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
