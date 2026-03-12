import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ExpenseFilterModal } from './expense-filter-modal';

describe('ExpenseFilterModal', () => {
  let component: ExpenseFilterModal;
  let fixture: ComponentFixture<ExpenseFilterModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExpenseFilterModal]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ExpenseFilterModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
