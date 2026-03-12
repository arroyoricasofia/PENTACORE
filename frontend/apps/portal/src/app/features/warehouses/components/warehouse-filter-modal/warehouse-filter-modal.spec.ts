import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WarehouseFilterModal } from './warehouse-filter-modal';

describe('WarehouseFilterModal', () => {
  let component: WarehouseFilterModal;
  let fixture: ComponentFixture<WarehouseFilterModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WarehouseFilterModal]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WarehouseFilterModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
