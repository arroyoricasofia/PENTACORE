import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { of } from 'rxjs';

import { ReleasingPage } from './releasing-page';
import { ReleasingApiService } from '../../services/releasing-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';

describe('ReleasingPage', () => {
  let component: ReleasingPage;
  let fixture: ComponentFixture<ReleasingPage>;

  const releasingApiMock = {
    getAll: () =>
      of({
        releasing: [],
        meta: {
          total: 0,
          currentPage: 1,
          perPage: 5,
          lastPage: 1,
          firstPage: 1,
          firstPageUrl: '',
          lastPageUrl: '',
          nextPageUrl: null,
          previousPageUrl: null,
        },
      }),
    getQueue: () => of([]),
    getQueueStream: () => of([]),
  };

  const warehouseApiMock = {
    getAll: () => of([]),
    getMyWarehouses: () => of([]),
    getById: () => of({ warehouse: null, staff: [] }),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReleasingPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParams: {},
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: ReleasingApiService, useValue: releasingApiMock },
        { provide: WarehouseApiService, useValue: warehouseApiMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ReleasingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should return status-in-transit and dot-orange for IN_TRANSIT status', () => {
    expect(component.getStatusClass('in transit')).toBe('status-in-transit');
    expect(component.getDotClass('in transit')).toBe('dot-orange');
  });
});
