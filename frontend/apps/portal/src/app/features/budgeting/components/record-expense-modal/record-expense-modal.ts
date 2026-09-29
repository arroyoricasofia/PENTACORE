import { Title } from '@angular/platform-browser';
import { Component, EventEmitter, inject, Input, Output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { BudgetingCategory } from '@pentacore/models';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

export interface ExpenseForm {
  name: string;
  category: BudgetingCategory;
  cost: number;
  description?: string;
}

@Component({
  selector: 'app-record-expense-modal',
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    InputNumberModule,
    InputGroupModule,
    InputGroupAddonModule,
    ReactiveFormsModule,
  ],
  templateUrl: './record-expense-modal.html',
  styleUrl: './record-expense-modal.scss',
})
export class RecordExpenseModal implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  ngOnInit(): void {
    this.titleService.setTitle(`Record Expense | ${this.brandThemeService.companyName()}`);
  }

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() submitted = new EventEmitter<ExpenseForm>();
  private fb = inject(FormBuilder);

  form: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    category: [BudgetingCategory.BILLS, Validators.required],
    cost: [null, [Validators.required, Validators.min(0.01)]],
    description: [''],
  });

  categories = [
    { label: 'Bills & Utilities', value: BudgetingCategory.BILLS },
    { label: 'Purchase Order', value: BudgetingCategory.PURCHASE_ORDER },
    { label: 'Salary & Payroll', value: BudgetingCategory.SALARY },
    { label: 'Miscellaneous', value: BudgetingCategory.MISCELLANEOUS },
    { label: 'Adjustment', value: BudgetingCategory.ADJUSTMENT },
    { label: 'Sales Related', value: BudgetingCategory.SALES },
  ];

  isInvalid(field: string): boolean {
    const control = this.form.get(field);
    return !!(control && control.invalid && control.touched);
  }

  getError(field: string): string {
    const control = this.form.get(field);
    if (!control || !control.errors || !control.touched) return '';
    if (control.errors['required']) return 'This field is required.';
    if (control.errors['minlength'])
      return `Minimum ${control.errors['minlength'].requiredLength} characters.`;
    if (control.errors['min']) return 'Cost must be greater than 0.';
    return '';
  }

  onClose(): void {
    this.visible = false;
    this.visibleChange.emit(false);
    this.form.reset({ category: BudgetingCategory.BILLS });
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
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.submitted.emit(this.form.value);
    this.onClose();
  }
}

