import { Title } from '@angular/platform-browser';
import { Component, EventEmitter, inject, Input, Output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { DatePickerModule } from 'primeng/datepicker';

export interface ExpenseFilterValues {
  sortBy: string | null;
  category: string | null;
  startDate: Date | null;
  endDate: Date | null;
  minCost: number | null;
  maxCost: number | null;
}
@Component({
  selector: 'app-expense-filter-modal',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    SelectModule,
    InputNumberModule,
    InputGroupModule,
    InputGroupAddonModule,
    DatePickerModule,
  ],
  templateUrl: './expense-filter-modal.html',
  styleUrl: './expense-filter-modal.scss',
})
export class ExpenseFilterModal implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Expenses | Pentacore');
  }

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() filterApplied = new EventEmitter<ExpenseFilterValues>();
  private fb = inject(FormBuilder);

  form: FormGroup = this.fb.group({
    sortBy: [null],
    category: [null],
    startDate: [null],
    endDate: [null],
    minCost: [null],
    maxCost: [null],
  });

  sortOptions = [
    { label: 'Date (Newest First)', value: 'date_desc' },
    { label: 'Date (Oldest First)', value: 'date_asc' },
    { label: 'Cost (High to Low)', value: 'cost_desc' },
    { label: 'Cost (Low to High)', value: 'cost_asc' },
    { label: 'Name (A-Z)', value: 'name_asc' },
  ];

  categories = [
    { label: 'Office Supplies', value: 'Office Supplies' },
    { label: 'Utilities', value: 'Utilities' },
    { label: 'Salaries', value: 'Salaries' },
    { label: 'Rent', value: 'Rent' },
    { label: 'Marketing', value: 'Marketing' },
    { label: 'Transportation', value: 'Transportation' },
    { label: 'Miscellaneous', value: 'Miscellaneous' },
  ];

  onReset(): void {
    this.form.reset();
  }

  onApply(): void {
    this.filterApplied.emit(this.form.value);
    this.onClose();
  }

  onClose(): void {
    this.visible = false;
    this.visibleChange.emit(false);
  }
}
