import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';
import { CouponType } from '@pentacore/models';

export interface CouponFilterValues {
  couponType: CouponType | null;
  status: ('ACTIVE' | 'INACTIVE')[] | null;
  visibility: 'private' | 'public' | null;
}

@Component({
  selector: 'app-coupons-filter-modal',
  imports: [CommonModule, FormsModule, DialogModule, ButtonModule, SelectModule, MultiSelectModule],
  templateUrl: './coupons-filter-modal.html',
  styleUrl: './coupons-filter-modal.scss',
})
export class CouponsFilterModal implements OnChanges {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() filterApplied = new EventEmitter<CouponFilterValues>();

  couponType: CouponType | null = null;
  status: ('ACTIVE' | 'INACTIVE')[] | null = null;
  visibility: 'private' | 'public' | null = null;

  couponTypeOptions = [
    { label: 'Percentage Discount', value: CouponType.PERCENTAGE },
    { label: 'Fixed Amount Discount', value: CouponType.VALUE },
  ];

  statusOptions = [
    { label: 'Active', value: 'ACTIVE' as const },
    { label: 'Inactive', value: 'INACTIVE' as const },
  ];

  visibilityOptions = [
    { label: 'Private (hidden from public)', value: 'private' as const },
    { label: 'Public', value: 'public' as const },
  ];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === false) {
      // Don't reset on close — preserve filter state
    }
  }

  onReset(): void {
    this.couponType = null;
    this.status = null;
    this.visibility = null;
    this.filterApplied.emit({
      couponType: null,
      status: null,
      visibility: null,
    });
  }

  onApply(): void {
    this.filterApplied.emit({
      couponType: this.couponType,
      status: this.status,
      visibility: this.visibility,
    });
  }
}
