import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { InventoryItem, SelectFromInventoryModal } from './select-from-inventory-modal';
import { InventoryApiService } from '../../../inventory/services/inventory-api';
import { InventoryStatus, ProductType, SupplyType } from '@pentacore/models';

describe('SelectFromInventoryModal', () => {
  let component: SelectFromInventoryModal;
  let fixture: ComponentFixture<SelectFromInventoryModal>;

  beforeEach(async () => {
    const mockInventoryApi = {
      getAll: vi.fn(() => of({ data: [], meta: { currentPage: 1, lastPage: 1 } })),
    };

    await TestBed.configureTestingModule({
      imports: [SelectFromInventoryModal],
      providers: [
        { provide: InventoryApiService, useValue: mockInventoryApi },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectFromInventoryModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should correctly identify already added items from existingVariationIds', () => {
    component.existingVariationIds = [45, 99];

    const item1: InventoryItem = {
      id: '45',
      variationId: 45,
      inventoryId: 1,
      productName: 'Product 1',
      variant: 'Variant 1',
      sku: 'SKU-1',
      alertLevel: 5,
      currentStock: 10,
      stockGood: 10,
      stockSemiDamaged: 0,
      stockDamaged: 0,
      orderAmount: 5,
      status: InventoryStatus.IN_STOCK,
      productType: ProductType.FAST,
      unit: 'pcs',
      selected: false,
      bufferStock: 0,
      buyingPrice: 100,
    };

    const item2: InventoryItem = {
      ...item1,
      id: '50',
      variationId: 50,
      sku: 'SKU-2',
    };

    expect(component.isItemAlreadyAdded(item1)).toBe(true);
    expect(component.isItemAlreadyAdded(item2)).toBe(false);
  });

  it('should only emit newly selected items not in existingVariationIds', () => {
    component.existingVariationIds = [45];

    const item1: InventoryItem = {
      id: '45',
      variationId: 45,
      inventoryId: 1,
      productName: 'Product 1',
      variant: 'Variant 1',
      sku: 'SKU-1',
      alertLevel: 5,
      currentStock: 10,
      stockGood: 10,
      stockSemiDamaged: 0,
      stockDamaged: 0,
      orderAmount: 5,
      status: InventoryStatus.IN_STOCK,
      productType: ProductType.FAST,
      unit: 'pcs',
      selected: true,
      bufferStock: 0,
      buyingPrice: 100,
    };

    const item2: InventoryItem = {
      ...item1,
      id: '50',
      variationId: 50,
      sku: 'SKU-2',
      selected: true,
    };

    component.allItems = [item1, item2];
    component.filteredItems = [item1, item2];

    const emitSpy = vi.spyOn(component.itemsSelected, 'emit');
    component.onAddSelected();

    expect(emitSpy).toHaveBeenCalledWith([
      expect.objectContaining({
        variationId: 50,
        amount: 5,
        supply: SupplyType.GOOD,
      }),
    ]);
  });
});

