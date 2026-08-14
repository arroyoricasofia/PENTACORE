import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SelectFromOrderModal } from './select-from-order-modal';

describe('SelectFromOrderModal', () => {
  let component: SelectFromOrderModal;
  let fixture: ComponentFixture<SelectFromOrderModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectFromOrderModal],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectFromOrderModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
