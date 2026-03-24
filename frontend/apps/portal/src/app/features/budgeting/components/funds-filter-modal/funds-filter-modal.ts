import { Title } from '@angular/platform-browser';
import { Component, EventEmitter, inject, Input, Output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { DatePickerModule } from 'primeng/datepicker';

export interface FundsFilterValues {
  sortBy: string | null;
  source: string | null;
  startDate: string | null;
  endDate: string | null;
  minAmount: number | null;
  maxAmount: number | null;
}
@Component({
  selector: 'app-funds-filter-modal',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    SelectModule,
    InputTextModule,
    InputNumberModule,
    InputGroupModule,
    InputGroupAddonModule,
    DatePickerModule,
  ],
  templateUrl: './funds-filter-modal.html',
  styleUrl: './funds-filter-modal.scss',
})
export class FundsFilterModal implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Funds | Pentacore');
  }

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() filterApplied = new EventEmitter<FundsFilterValues>();
  private fb = inject(FormBuilder);

  form: FormGroup = this.fb.group({
    sortBy: [null],
    source: [null],
    startDate: [null],
    endDate: [null],
    minAmount: [null],
    maxAmount: [null],
  });

  sortOptions = [
    { label: 'Date (Newest First)', value: 'date_desc' },
    { label: 'Date (Oldest First)', value: 'date_asc' },
    { label: 'Amount (High to Low)', value: 'amount_desc' },
    { label: 'Amount (Low to High)', value: 'amount_asc' },
    { label: 'Fund Name (A-Z)', value: 'name_asc' },
  ];

  sourceOptions = [
    { label: 'Bank Transfer', value: 'Bank Transfer' },
    { label: 'Cash', value: 'Cash' },
    { label: 'Online Payment', value: 'Online Payment' },
    { label: 'Check', value: 'Check' },
    { label: 'Other', value: 'Other' },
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
