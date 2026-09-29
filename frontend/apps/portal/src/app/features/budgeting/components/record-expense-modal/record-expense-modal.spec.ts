import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { RecordExpenseModal } from './record-expense-modal';
import { BudgetingCategory } from '@pentacore/models';

describe('RecordExpenseModal', () => {
  let component: RecordExpenseModal;
  let fixture: ComponentFixture<RecordExpenseModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecordExpenseModal],
    }).compileComponents();

    fixture = TestBed.createComponent(RecordExpenseModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize form with defaults', () => {
    expect(component.form.get('category')?.value).toBe(BudgetingCategory.BILLS);
    expect(component.form.get('cost')?.value).toBeNull();
    expect(component.form.valid).toBe(false);
  });

  it('should validate and emit submitted expense payload on submit', () => {
    vi.spyOn(component.submitted, 'emit');

    component.form.patchValue({
      name: 'Internet Subscription',
      category: BudgetingCategory.BILLS,
      cost: 2999,
      description: 'Fiber line',
    });

    expect(component.form.valid).toBe(true);

    component.onSubmit();

    expect(component.submitted.emit).toHaveBeenCalledWith({
      name: 'Internet Subscription',
      category: BudgetingCategory.BILLS,
      cost: 2999,
      description: 'Fiber line',
    });
    expect(component.visible).toBe(false);
  });

  it('should trigger onSubmit on Enter keydown in inputs', () => {
    vi.spyOn(component, 'onSubmit');
    const inputEl = document.createElement('input');
    const event = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    Object.defineProperty(event, 'target', { value: inputEl });

    component.onKeyDown(event);

    expect(component.onSubmit).toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
  });

  it('should ignore Enter keydown when dropdown is open or on select trigger', () => {
    vi.spyOn(component, 'onSubmit');
    const selectEl = document.createElement('div');
    selectEl.classList.add('p-select');
    const event = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    Object.defineProperty(event, 'target', { value: selectEl });

    component.onKeyDown(event);

    expect(component.onSubmit).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });
});

