import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SelectOrdersModal } from './select-orders-modal';

describe('SelectOrdersModal', () => {
  let component: SelectOrdersModal;
  let fixture: ComponentFixture<SelectOrdersModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectOrdersModal],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectOrdersModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
