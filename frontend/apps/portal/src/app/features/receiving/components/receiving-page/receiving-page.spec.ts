import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { ReceivingPage } from './receiving-page';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { InventoryOrderApiService } from '../../services/inventory-order-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { AuthService } from '../../../../core/services/auth-service';

describe('ReceivingPage', () => {
  let component: ReceivingPage;
  let fixture: ComponentFixture<ReceivingPage>;

  beforeEach(async () => {
    const mockInventoryOrderApi = {
      getAll: () =>
        of({
          orders: [],
          meta: { total: 0 },
          summary: { pendingCount: 0 },
        }),
    };

    const mockWarehouseApi = {
      getAll: () => of([]),
      getMyWarehouses: () => of([]),
    };

    const mockAuthService = {
      hasPermission: () => true,
      isWarehouseRestricted: () => false,
      allowedWarehouseIds: () => [],
    };

    await TestBed.configureTestingModule({
      imports: [ReceivingPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: InventoryOrderApiService, useValue: mockInventoryOrderApi },
        { provide: WarehouseApiService, useValue: mockWarehouseApi },
        { provide: AuthService, useValue: mockAuthService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ReceivingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});