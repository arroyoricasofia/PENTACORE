import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { ReleasingDetailsPage } from './releasing-details-page';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { ReleasingApiService } from '../../services/releasing-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { ConfirmationService } from 'primeng/api';

describe('ReleasingDetailsPage', () => {
  let component: ReleasingDetailsPage;
  let fixture: ComponentFixture<ReleasingDetailsPage>;

  const releasingApiMock = {
    getOrderReleases: () => of(null),
    addToQueue: () => of(undefined),
    cancelQueue: () => of(undefined),
    beginProcessing: () => of(undefined),
    downloadPdf: () => of(new Blob()),
    store: () => of(null),
  };

  const warehouseApiMock = {
    getAll: () => of([]),
    getMyWarehouses: () => of([]),
    getById: () => of({ warehouse: null, staff: [] }),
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
      imports: [ReleasingDetailsPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({}),
              queryParamMap: convertToParamMap({}),
              queryParams: {},
            },
          },
        },
        { provide: ReleasingApiService, useValue: releasingApiMock },
        { provide: WarehouseApiService, useValue: warehouseApiMock },
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ReleasingDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
