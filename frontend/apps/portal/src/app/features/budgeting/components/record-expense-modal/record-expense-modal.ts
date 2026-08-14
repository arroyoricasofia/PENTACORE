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
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';
interface ExpenseForm {
  date: Date | null;
  name: string;
  category: string | null;
  costType: string;
  cost: number | null;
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
    DatePickerModule,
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
    date: [null, Validators.required],
    name: ['', [Validators.required, Validators.minLength(2)]],
    category: [null, Validators.required],
    costType: ['Fixed Amount', Validators.required],
    cost: [null, [Validators.required, Validators.min(0.01)]],
  });

  categories = [
    { label: 'Office Supplies', value: 'Office Supplies' },
    { label: 'Utilities', value: 'Utilities' },
    { label: 'Salaries', value: 'Salaries' },
    { label: 'Rent', value: 'Rent' },
    { label: 'Marketing', value: 'Marketing' },
    { label: 'Transportation', value: 'Transportation' },
    { label: 'Miscellaneous', value: 'Miscellaneous' },
  ];

  costTypes = [
    { label: 'Fixed Amount', value: 'Fixed Amount' },
    { label: 'Percentage', value: 'Percentage' },
    { label: 'Variable', value: 'Variable' },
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
    this.form.reset({ costType: 'Fixed Amount' });
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.submitted.emit(this.form.value);
    this.onClose();
  }
}
