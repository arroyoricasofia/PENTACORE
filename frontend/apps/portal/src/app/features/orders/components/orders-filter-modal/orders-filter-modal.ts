import { Title } from '@angular/platform-browser';
import { Component, EventEmitter, Input, Output, OnInit, inject } from '@angular/core';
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

export interface OrderFilter {
  statuses: string[];
  product: string | null;
  soldToParty: string;
  amountMin: number | null;
  amountMax: number | null;
  startDate: Date | null;
  endDate: Date | null;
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
export class OrdersFilterModal implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Orders | Pentacore');
  }

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() filterApplied = new EventEmitter<OrderFilter>();

  statusOptions = ['Ongoing', 'Action Required', 'For Release', 'Cancelled', 'Completed'];
  productOptions = ['Oak Marine Plywood', 'Melamine Board', 'Plywood 3/4', 'MDF Board'];

  selectedStatuses: string[] = [];
  selectedProduct: string | null = null;
  soldToParty = '';
  amountMin: number | null = null;
  amountMax: number | null = null;
  startDate: Date | null = null;
  endDate: Date | null = null;

  onApply() {
    this.filterApplied.emit({
      statuses: this.selectedStatuses,
      product: this.selectedProduct,
      soldToParty: this.soldToParty,
      amountMin: this.amountMin,
      amountMax: this.amountMax,
      startDate: this.startDate,
      endDate: this.endDate,
    });
    this.visible = false;
    this.visibleChange.emit(false);
  }

  onReset() {
    this.selectedStatuses = [];
    this.selectedProduct = null;
    this.soldToParty = '';
    this.amountMin = null;
    this.amountMax = null;
    this.startDate = null;
    this.endDate = null;
  }
}
