import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SelectItems } from './select-items';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { InventoryApiService } from '../../../inventory/services/inventory-api';
import { of } from 'rxjs';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';

describe('SelectItems', () => {
  let component: SelectItems;
  let fixture: ComponentFixture<SelectItems>;

  beforeEach(async () => {
    const mockWarehouseApi = {
      getAll: () => of([]),
    };

    const mockInventoryApi = {
      getAll: () => of({ data: [], meta: {} }),
    };

    await TestBed.configureTestingModule({
      imports: [SelectItems],
      providers: [
        { provide: WarehouseApiService, useValue: mockWarehouseApi },
        { provide: InventoryApiService, useValue: mockInventoryApi },
        provideAnimationsAsync('noop'),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectItems);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
