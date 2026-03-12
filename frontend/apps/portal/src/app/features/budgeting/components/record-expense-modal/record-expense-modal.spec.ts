import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RecordExpenseModal } from './record-expense-modal';

describe('RecordExpenseModal', () => {
  let component: RecordExpenseModal;
  let fixture: ComponentFixture<RecordExpenseModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecordExpenseModal]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RecordExpenseModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
