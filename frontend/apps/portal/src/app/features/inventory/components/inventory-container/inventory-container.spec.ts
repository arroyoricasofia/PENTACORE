import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InventoryContainer } from './inventory-container';

import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';

describe('InventoryContainer', () => {
  let component: InventoryContainer;
  let fixture: ComponentFixture<InventoryContainer>;

  const warehouseApiMock = {
    getAll: () => of([]),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InventoryContainer],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: of(convertToParamMap({})),
          },
        },
        { provide: WarehouseApiService, useValue: warehouseApiMock },
        Title
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(InventoryContainer);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
