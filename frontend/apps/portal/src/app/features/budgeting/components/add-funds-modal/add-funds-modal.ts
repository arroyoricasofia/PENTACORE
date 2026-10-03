import { Component, EventEmitter, inject, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { BudgetingCategory } from '@pentacore/models';

export interface AddFundsPayload {
  fundName: string;
  source: string;
  category: BudgetingCategory;
  amount: number;
}

@Component({
  selector: 'app-add-funds-modal',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    InputNumberModule,
    InputGroupModule,
    InputGroupAddonModule,
  ],
  templateUrl: './add-funds-modal.html',
  styleUrl: './add-funds-modal.scss',
})
export class AddFundsModal {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() submitted = new EventEmitter<AddFundsPayload>();

  private fb = inject(FormBuilder);

  form: FormGroup = this.fb.group({
    fundName: ['', [Validators.required, Validators.minLength(2)]],
    source: ['', Validators.required],
    category: [BudgetingCategory.SALES, Validators.required],
    amount: [null, [Validators.required, Validators.min(0.01)]],
  });

  formSubmitted = false;

  categories = [
    { label: 'Sales & Revenue', value: BudgetingCategory.SALES },
    { label: 'Miscellaneous', value: BudgetingCategory.MISCELLANEOUS },
    { label: 'Adjustment', value: BudgetingCategory.ADJUSTMENT },
  ];

  isInvalid(field: string): boolean {
    const control = this.form.get(field);
    return !!(control && control.invalid && this.formSubmitted);
  }

  getError(field: string): string {
    const control = this.form.get(field);
    if (!control || !control.errors || !this.formSubmitted) return '';
    if (control.errors['required']) return 'This field is required.';
    if (control.errors['minlength'])
      return `Minimum ${control.errors['minlength'].requiredLength} characters.`;
    if (control.errors['min']) return 'Amount must be greater than 0.';
    return '';
  }

  onClose(): void {
    this.visible = false;
    this.visibleChange.emit(false);
    this.formSubmitted = false;
    this.form.reset({
      category: BudgetingCategory.SALES,
    });
  }

  onKeyDown(event: Event): void {
    if (document.querySelector('.p-select-overlay')) {
      return;
    }
    const target = event.target as HTMLElement;
    if (target?.tagName === 'BUTTON' && target.getAttribute('type') !== 'submit') {
      return;
    }
    if (target?.closest('.p-select')) {
      return;
    }
    event.preventDefault();
    this.onSubmit();
  }

  onSubmit(): void {
    this.formSubmitted = true;
    if (this.form.invalid) return;
    this.submitted.emit(this.form.value);
    this.onClose();
  }
}


