import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StockMovementsPage } from './stock-movements-page';

describe('StockMovementsPage', () => {
  let component: StockMovementsPage;
  let fixture: ComponentFixture<StockMovementsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StockMovementsPage],
    }).compileComponents();

    fixture = TestBed.createComponent(StockMovementsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
