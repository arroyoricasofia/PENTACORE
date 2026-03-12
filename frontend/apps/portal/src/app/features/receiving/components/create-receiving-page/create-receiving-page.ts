import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DatePickerModule } from 'primeng/datepicker';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import {
  SelectFromNeededModal,
  SupplyItem,
} from '../select-from-needed-modal/select-from-needed-modal';
import {
  InventoryItem,
  SelectFromInventoryModal,
} from '../select-from-inventory-modal/select-from-inventory-modal';

export type OrderType = 'order' | 'transfer';

interface SelectOption {
  label: string;
  value: string;
}

interface ReceiveItem {
  id: string;
  productName: string;
  variant: string;
  sku: string;
  amount: number;
  unit: string;
  currentSupply: number;
  warehouseSupply: number;
  supplyType: string;
}

@Component({
  selector: 'app-create-receiving-page',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    SelectModule,
    InputNumberModule,
    InputGroupModule,
    InputGroupAddonModule,
    ConfirmDialogModule,
    SelectButtonModule,
    DatePickerModule,
    SelectFromNeededModal,
    SelectFromInventoryModal,
  ],
  providers: [ConfirmationService],

  templateUrl: './create-receiving-page.html',
  styleUrl: './create-receiving-page.scss',
})
export class CreateReceivingPage implements OnInit {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);

  orderType: OrderType = 'order';
  selectedWarehouse = 'warehouse-a';
  selectedSource = '';
  purchaseAmount: number | null = null;
  expectedArrival: Date | null = null;
  showSelectFromNeededModal = false;
  showSelectFromInventoryModal = false;
  submitted = false;

  orderTypeOptions = [
    { label: 'Order', value: 'order' },
    { label: 'Transfer', value: 'transfer' },
  ];

  warehouseOptions: SelectOption[] = [
    { label: 'Warehouse A', value: 'warehouse-a' },
    { label: 'Warehouse B', value: 'warehouse-b' },
    { label: 'Warehouse C', value: 'warehouse-c' },
  ];

  supplierOptions: SelectOption[] = [
    { label: 'China', value: 'China' },
    { label: 'Local Supplier', value: 'Local Supplier' },
    { label: 'Imported', value: 'Imported' },
  ];

  warehouseSourceOptions: SelectOption[] = [
    { label: 'Warehouse B', value: 'Warehouse B' },
    { label: 'Warehouse C', value: 'Warehouse C' },
  ];

  supplyTypeOptions: SelectOption[] = [
    { label: 'Usable Stock', value: 'usable' },
    { label: 'Damaged', value: 'damaged' },
    { label: 'Semi Damaged', value: 'semi-damaged' },
  ];

  items: ReceiveItem[] = [
    {
      id: '1',
      productName: 'Oak Marine Plywood',
      variant: '4 x 8 ft · Oak · 1/4 6mm',
      sku: 'MP01-4XB-OAK-6MM',
      amount: 50,
      unit: 'Pieces (pcs)',
      currentSupply: 850,
      warehouseSupply: 850,
      supplyType: 'usable',
    },
    {
      id: '2',
      productName: 'Oak Marine Plywood',
      variant: '4 x 8 ft · Oak · 1/4 6mm',
      sku: 'MP01-4XB-OAK-6MM',
      amount: 50,
      unit: 'Feet (ft)',
      currentSupply: 850,
      warehouseSupply: 850,
      supplyType: 'usable',
    },
  ];

  ngOnInit(): void {
    this.selectedSource = this.supplierOptions[0].value;
  }

  // ── Validation helpers ──────────────────────────────────────

  get isWarehouseInvalid(): boolean {
    return this.submitted && !this.selectedWarehouse;
  }

  get isSourceInvalid(): boolean {
    return this.submitted && !this.selectedSource;
  }

  get isArrivalInvalid(): boolean {
    return this.submitted && !this.expectedArrival;
  }

  get isItemsEmpty(): boolean {
    return this.submitted && this.items.length === 0;
  }

  isAmountInvalid(item: ReceiveItem): boolean {
    return this.submitted && (!item.amount || item.amount <= 0);
  }

  get isPurchaseAmountInvalid(): boolean {
    return (
      this.submitted &&
      this.orderType === 'order' &&
      (!this.purchaseAmount || this.purchaseAmount <= 0)
    );
  }

  get isFormValid(): boolean {
    return (
      !!this.selectedWarehouse &&
      !!this.selectedSource &&
      !!this.expectedArrival &&
      (this.orderType !== 'order' || (!!this.purchaseAmount && this.purchaseAmount > 0)) &&
      this.items.length > 0 &&
      this.items.every(i => i.amount > 0)
    );
  }

  // ── Actions ─────────────────────────────────────────────────

  setOrderType(type: OrderType): void {
    this.orderType = type;
    this.selectedSource =
      type === 'order' ? this.supplierOptions[0].value : this.warehouseSourceOptions[0].value;
  }
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  onAmountChange(): void {}

  onSelectFromNeeded(): void {
    this.showSelectFromNeededModal = true;
  }

  onChooseItem(): void {
    this.showSelectFromInventoryModal = true;
  }

  onNeededAdded(selected: SupplyItem[]): void {
    const existingIds = new Set(this.items.map(i => i.id));
    const newItems: ReceiveItem[] = selected
      .filter(i => !existingIds.has(i.id))
      .map(i => ({
        id: i.id,
        productName: i.productName,
        variant: i.variant,
        sku: i.sku,
        amount: 0,
        unit: i.unit,
        currentSupply: i.currentStock,
        warehouseSupply: i.currentStock,
        supplyType: 'usable',
      }));
    this.items = [...this.items, ...newItems];
  }

  onInventoryAdded(selected: InventoryItem[]): void {
    const existingIds = new Set(this.items.map(i => i.id));
    const newItems: ReceiveItem[] = selected
      .filter(i => !existingIds.has(i.id))
      .map(i => ({
        id: i.id,
        productName: i.productName,
        variant: i.variant,
        sku: i.sku,
        amount: i.orderAmount ?? 0,
        unit: i.unit,
        currentSupply: i.currentStock,
        warehouseSupply: i.currentStock,
        supplyType: 'usable',
      }));
    this.items = [...this.items, ...newItems];
  }

  removeItem(id: string): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to remove this item?',
      header: 'Remove Item',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, remove',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.items = this.items.filter(i => i.id !== id);
      },
    });
  }

  onCancel(): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel? All unsaved changes will be lost.',
      header: 'Discard Changes',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['/receiving']),
    });
  }

  onSave(): void {
    console.log('Save draft');
  }

  onConfirm(): void {
    this.submitted = true;
    if (!this.isFormValid) return;

    console.log(this.orderType === 'order' ? 'Confirm Order' : 'Confirm Transfer');
    this.router.navigate(['/receiving'], { queryParams: { toast: 'created' } });
  }

  navigateToReceiveDetails(): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel? All unsaved changes will be lost.',
      header: 'Discard Changes',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['/receiving']),
    });
  }
}
