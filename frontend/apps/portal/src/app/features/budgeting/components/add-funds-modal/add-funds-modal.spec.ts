import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AddFundsModal } from './add-funds-modal';
import { BudgetingCategory } from '@pentacore/models';

describe('AddFundsModal', () => {
  let component: AddFundsModal;
  let fixture: ComponentFixture<AddFundsModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddFundsModal],
    }).compileComponents();

    fixture = TestBed.createComponent(AddFundsModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize form with defaults and be invalid initially', () => {
    expect(component.form.get('category')?.value).toBe(BudgetingCategory.SALES);
    expect(component.form.get('amount')?.value).toBeNull();
    expect(component.form.valid).toBe(false);
  });

  it('should validate required fields and emit submitted payload with fixed amount', () => {
    vi.spyOn(component.submitted, 'emit');

    component.form.patchValue({
      fundName: 'Initial Seed Capital',
      source: 'Bank Transfer',
      category: BudgetingCategory.SALES,
      amount: 150000,
    });

    expect(component.form.valid).toBe(true);

    component.onSubmit();

    expect(component.submitted.emit).toHaveBeenCalledWith({
      fundName: 'Initial Seed Capital',
      source: 'Bank Transfer',
      category: BudgetingCategory.SALES,
      amount: 150000,
    });
    expect(component.visible).toBe(false);
  });

  it('should not emit if form is invalid', () => {
    vi.spyOn(component.submitted, 'emit');

    component.onSubmit();

    expect(component.submitted.emit).not.toHaveBeenCalled();
    expect(component.formSubmitted).toBe(true);
    expect(component.isInvalid('fundName')).toBe(true);
    expect(component.isInvalid('amount')).toBe(true);
  });

  it('should reset form fields on close', () => {
    component.form.patchValue({
      fundName: 'Temporary Fund',
      source: 'Cash',
      category: BudgetingCategory.ADJUSTMENT,
      amount: 5000,
    });

    component.onClose();

    expect(component.visible).toBe(false);
    expect(component.formSubmitted).toBe(false);
    expect(component.form.get('fundName')?.value).toBeNull();
    expect(component.form.get('category')?.value).toBe(BudgetingCategory.SALES);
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


