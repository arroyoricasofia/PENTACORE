import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { StockMovementsPage } from './stock-movements-page';
import { StockMovementStore } from '../../store/stock-movement.store';

describe('StockMovementsPage', () => {
  let component: StockMovementsPage;
  let fixture: ComponentFixture<StockMovementsPage>;

  beforeEach(async () => {
    const mockStockMovementStore = {
      loading: signal(false),
      items: signal([]),
      page: signal(1),
      pageSize: signal(10),
      totalRecords: signal(0),
      apiParams: signal({ page: 1, page_size: 10 }),
      error: signal<string | null>(null),
      patch: () => void 0,
      load: () => void 0,
    };

    await TestBed.configureTestingModule({
      imports: [StockMovementsPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
      ],
    })
      .overrideComponent(StockMovementsPage, {
        set: {
          providers: [{ provide: StockMovementStore, useValue: mockStockMovementStore }],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(StockMovementsPage);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();

    expect(component).toBeTruthy();
  });
});
