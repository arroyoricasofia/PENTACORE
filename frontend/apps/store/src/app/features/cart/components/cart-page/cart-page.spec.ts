import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CartItem as CartItemDto } from '@pentacore/models';
import { CartPage } from './cart-page';
import { CartItem, extractWarehouses, resolveSelectedWarehouseId } from '../../store/cart.store';

describe('CartPage & Warehouse Auto-Selection', () => {
  let component: CartPage;
  let fixture: ComponentFixture<CartPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CartPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CartPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should extract and prioritize default warehouse', () => {
    const mockItems: CartItem[] = [
      {
        id: 1,
        productId: 10,
        categoryId: 1,
        variationId: 100,
        name: 'Plywood',
        price: 500,
        quantity: 2,
        increment: 1,
        imageUrl: '',
        selected: true,
        specs: [],
        rawVariation: {
          id: 100,
          productId: 10,
          sku: 'PLY-01',
          prices: [
            {
              variationId: 100,
              warehouseId: 'wh_secondary',
              price: 550,
              warehouse: { id: 'wh_secondary', name: 'Secondary Hub', isDefault: false },
            },
            {
              variationId: 100,
              warehouseId: 'wh_main',
              price: 500,
              warehouse: { id: 'wh_main', name: 'Main Hub', isDefault: true },
            },
          ],
        } as unknown as CartItemDto['variation'],
      },
    ];

    const warehouses = extractWarehouses(mockItems);
    expect(warehouses.length).toBe(2);
    expect(warehouses[0].id).toBe('wh_main');
    expect(warehouses[0].isDefault).toBe(true);

    const autoSelected = resolveSelectedWarehouseId(mockItems, null);
    expect(autoSelected).toBe('wh_main');
  });

  it('should preserve user selected warehouse if it exists in available warehouses', () => {
    const mockItems: CartItem[] = [
      {
        id: 1,
        productId: 10,
        categoryId: 1,
        variationId: 100,
        name: 'Plywood',
        price: 500,
        quantity: 2,
        increment: 1,
        imageUrl: '',
        selected: true,
        specs: [],
        rawVariation: {
          id: 100,
          productId: 10,
          sku: 'PLY-01',
          prices: [
            {
              variationId: 100,
              warehouseId: 'wh_secondary',
              price: 550,
              warehouse: { id: 'wh_secondary', name: 'Secondary Hub', isDefault: false },
            },
            {
              variationId: 100,
              warehouseId: 'wh_main',
              price: 500,
              warehouse: { id: 'wh_main', name: 'Main Hub', isDefault: true },
            },
          ],
        } as unknown as CartItemDto['variation'],
      },
    ];

    const resolved = resolveSelectedWarehouseId(mockItems, 'wh_secondary');
    expect(resolved).toBe('wh_secondary');
  });
});

