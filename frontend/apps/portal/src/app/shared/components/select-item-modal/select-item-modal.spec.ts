import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SelectItemModal } from './select-item-modal';

describe('SelectItemModal', () => {
  let component: SelectItemModal;
  let fixture: ComponentFixture<SelectItemModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectItemModal],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectItemModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
