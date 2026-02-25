import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InventoryFilterModal } from './inventory-filter-modal';

describe('InventoryFilterModal', () => {
  let component: InventoryFilterModal;
  let fixture: ComponentFixture<InventoryFilterModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InventoryFilterModal]
    })
    .compileComponents();

    fixture = TestBed.createComponent(InventoryFilterModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
