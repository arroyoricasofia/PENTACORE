import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SelectItems } from './select-items';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { InventoryApiService } from '../../../inventory/services/inventory-api';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { Variation } from '@pentacore/models';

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
        MessageService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectItems);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should prioritize customer discount price over warehouse price when discount exists', () => {
    const mockVariation = {
      id: 101,
      name: 'Test Product Variation',
      sku: 'TPV-001',
      productId: 1,
      prices: [
        {
          warehouseId: 'wh-1',
          price: 500,
        },
      ],
    } as unknown as Variation;

    component.customerDiscountsMap = new Map([[101, 350]]);
    const price = component.getVariationPrice(mockVariation, 'wh-1');
    expect(price).toBe(350);
    expect(component.hasCustomerDiscount(101)).toBe(true);
  });

  it('should fallback to warehouse price when no customer discount exists', () => {
    const mockVariation = {
      id: 102,
      name: 'Regular Product',
      sku: 'RP-001',
      productId: 2,
      prices: [
        {
          warehouseId: 'wh-1',
          price: 500,
        },
      ],
    } as unknown as Variation;

    component.customerDiscountsMap = new Map([[101, 350]]);
    const price = component.getVariationPrice(mockVariation, 'wh-1');
    expect(price).toBe(500);
    expect(component.hasCustomerDiscount(102)).toBe(false);
  });
});
