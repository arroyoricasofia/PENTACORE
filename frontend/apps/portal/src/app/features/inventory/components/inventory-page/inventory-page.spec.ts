import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { InventoryPage } from './inventory-page';
import { InventoryStore } from '../../store/inventory.store';

describe('InventoryPage', () => {
  let component: InventoryPage;
  let fixture: ComponentFixture<InventoryPage>;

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

    const mockInventoryStore = {
      items: signal([]),
      loading: signal(false),
      totalRecords: signal(0),
      pageSize: signal(10),
      currentPage: signal(1),
      summary: signal({ active: 0, inactive: 0, critical: 0, lowStock: 0, outOfStock: 0 }),
      category: signal<number | null>(null),
      subCategory: signal<number | null>(null),
      status: signal([]),
      error: signal<string | null>(null),
      loadParams: { warehouseId: '', params: { page: 1, page_size: 10 } },
      patch: () => void 0,
      load: () => void 0,
    };

    await TestBed.configureTestingModule({
      imports: [InventoryPage],
      providers: [provideRouter([]), provideNoopAnimations()],
    })
      .overrideComponent(InventoryPage, {
        set: {
          providers: [{ provide: InventoryStore, useValue: mockInventoryStore }],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(InventoryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
