import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { AdjustmentsPage } from './adjustments-page';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { AdjustmentApiService } from '../../services/adjustment-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { AuthService } from '../../../../core/services/auth-service';

describe('AdjustmentsPage', () => {
  let component: AdjustmentsPage;
  let fixture: ComponentFixture<AdjustmentsPage>;

  const adjustmentApiMock = {
    getAll: () => of([]),
  };

  const warehouseApiMock = {
    getAll: () => of([]),
    getMyWarehouses: () => of([]),
  };

  const authServiceMock = {
    hasPermission: () => true,
    isWarehouseRestricted: () => false,
    allowedWarehouseIds: () => [],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdjustmentsPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: AdjustmentApiService, useValue: adjustmentApiMock },
        { provide: WarehouseApiService, useValue: warehouseApiMock },
        { provide: AuthService, useValue: authServiceMock },
      ],
    })
      .overrideTemplate(AdjustmentsPage, '<div></div>')
      .compileComponents();

    fixture = TestBed.createComponent(AdjustmentsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});