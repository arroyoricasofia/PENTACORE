import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SelectFromInventoryModal } from './select-from-inventory-modal';

describe('SelectFromInventoryModal', () => {
  let component: SelectFromInventoryModal;
  let fixture: ComponentFixture<SelectFromInventoryModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectFromInventoryModal],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectFromInventoryModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
