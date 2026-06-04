import { Title } from '@angular/platform-browser';
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  OnInit,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';

export interface CouponFilterValues {
  sortBy: string | null;
  couponType: string | null;
  expiryStart: Date | null;
  expiryEnd: Date | null;
  minValue: number | null;
  maxValue: number | null;
}
@Component({
  selector: 'app-coupons-filter-modal',
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    SelectModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    DatePickerModule,
    InputNumberModule,
  ],
  templateUrl: './coupons-filter-modal.html',
  styleUrl: './coupons-filter-modal.scss',
})
export class CouponsFilterModal implements OnChanges, OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Coupons | Pentacore');
  }

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() filterApplied = new EventEmitter<CouponFilterValues>();

  sortBy: string | null = null;
  couponType: string | null = null;
  expiryStart: Date | null = null;
  expiryEnd: Date | null = null;
  minValue: number | null = null;
  maxValue: number | null = null;

  sortOptions = [
    { label: 'Code A–Z', value: 'code_asc' },
    { label: 'Code Z–A', value: 'code_desc' },
    { label: 'Expiry (Earliest)', value: 'expiry_asc' },
    { label: 'Expiry (Latest)', value: 'expiry_desc' },
    { label: 'Value (Low–High)', value: 'value_asc' },
    { label: 'Value (High–Low)', value: 'value_desc' },
  ];

  couponTypeOptions = [
    { label: 'Percentage Discount', value: 'Percentage Discount' },
    { label: 'Fixed Amount Discount', value: 'Fixed Amount Discount' },
  ];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === false) {
      // Don't reset on close — preserve filter state
    }
  }

  onReset(): void {
    this.sortBy = null;
    this.couponType = null;
    this.expiryStart = null;
    this.expiryEnd = null;
    this.minValue = null;
    this.maxValue = null;
    this.filterApplied.emit({
      sortBy: null,
      couponType: null,
      expiryStart: null,
      expiryEnd: null,
      minValue: null,
      maxValue: null,
    });
  }

  onApply(): void {
    this.filterApplied.emit({
      sortBy: this.sortBy,
      couponType: this.couponType,
      expiryStart: this.expiryStart,
      expiryEnd: this.expiryEnd,
      minValue: this.minValue,
      maxValue: this.maxValue,
    });
  }
}
