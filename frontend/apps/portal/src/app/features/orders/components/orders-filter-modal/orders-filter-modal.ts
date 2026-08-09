import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { DatePickerModule } from 'primeng/datepicker';

import { CustomerOrderStatus } from '@pentacore/models';

export interface OrderFilter {
  status: CustomerOrderStatus | null;
  warehouseId: string | null;
  userId: string | null;
  from: Date | null;
  to: Date | null;
}

@Component({
  selector: 'app-orders-filter-modal',
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    CheckboxModule,
    SelectModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    DatePickerModule,
  ],
  templateUrl: './orders-filter-modal.html',
  styleUrl: './orders-filter-modal.scss',
})
export class OrdersFilterModal {

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() filterApplied = new EventEmitter<OrderFilter>();

  statusOptions = Object.values(CustomerOrderStatus).map(s => ({
    label: this.formatStatusLabel(s),
    value: s,
  }));

  private formatStatusLabel(status: string): string {
    if (status === CustomerOrderStatus.PAYMENT_RESUBMISSION) {
      return 'Payment Resubmission';
    }
    return status
      .split('_')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  selectedStatus: CustomerOrderStatus | null = null;
  warehouseId: string | null = null;
  userId: string | null = null;
  startDate: Date | null = null;
  endDate: Date | null = null;

  onApply() {
    this.filterApplied.emit({
      status: this.selectedStatus,
      warehouseId: this.warehouseId,
      userId: this.userId,
      from: this.startDate,
      to: this.endDate,
    });
    this.visible = false;
    this.visibleChange.emit(false);
  }

  onReset() {
    this.selectedStatus = null;
    this.warehouseId = null;
    this.userId = null;
    this.startDate = null;
    this.endDate = null;
  }
}
