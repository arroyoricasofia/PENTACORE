import { Title } from '@angular/platform-browser';
import { Component, EventEmitter, Input, Output, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { SelectModule } from 'primeng/select';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { InventoryApiService } from '../../../inventory/services/inventory-api';
import { Inventory, SupplyType, InventoryReportTime } from '@pentacore/models';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TableModule } from 'primeng/table';

export interface SelectedItem {
  variationId: number;
  description: string;
  qty: number;
  unitPrice: number;
  supply: SupplyType;
  total: number;
}

@Component({
  selector: 'app-select-items',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    SelectModule,
    ToastModule,
    IconFieldModule,
    InputIconModule,
    TableModule,
  ],
  providers: [MessageService],
  templateUrl: './select-items.html',
  styleUrl: './select-items.scss',
})
export class SelectItems implements OnInit {
  private titleService = inject(Title);
  private inventoryApi = inject(InventoryApiService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(query => {
      this.loadInventory(query);
    });
  }

  @Input() warehouseId: string | null = null;
  private _visible = false;
  @Input() 
  get visible() { return this._visible; }
  set visible(val: boolean) {
    this._visible = val;
    if (val) {
      this.loadInventory();
    } else {
      this.reset();
    }
  }
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() itemAdded = new EventEmitter<SelectedItem>();

  private messageService = inject(MessageService);

  searchQuery = '';
  private searchSubject = new Subject<string>();
  
  searchResults: Inventory[] = [];
  loading = false;
  hasSearched = false;
  
  selectedInventory: Inventory | null = null;

  selectedSupply: SupplyType | null = null;
  SupplyTypeEnum = SupplyType;
  quantity: number | null = null;
  price: number | null = null;
  total = 0;

  onSearch(event: Event) {
    const target = event.target as HTMLInputElement;
    this.searchQuery = target.value;
    this.searchSubject.next(target.value);
  }

  loadInventory(query = '') {
    this.loading = true;
    this.inventoryApi.getAll(this.warehouseId, { query, page: 1, page_size: 50, time: InventoryReportTime.END_OF_DAY, include_all: false }).subscribe({
      next: (res) => {
        // Use setTimeout to move the update to the next tick, avoiding NG0100
        setTimeout(() => {
          this.searchResults = res.data;
          this.loading = false;
          this.hasSearched = true;
          this.cdr.markForCheck();
        });
      },
      error: () => {
        setTimeout(() => {
          this.loading = false;
          this.hasSearched = true;
          this.cdr.markForCheck();
        });
      }
    });
  }

  selectResult(inventory: Inventory) {
    this.selectedInventory = inventory;
    this.selectedSupply = null;
    this.quantity = null;
    this.price = null;
    this.calculateTotal();
  }

  selectSupply(type: SupplyType) {
    this.selectedSupply = type;
    if (type === SupplyType.GOOD && this.selectedInventory?.variation) {
       this.price = this.selectedInventory.variation.price;
    } else {
       this.price = null;
    }
    this.calculateTotal();
  }

  calculateTotal() {
    this.total = (this.quantity ?? 0) * (this.price ?? 0);
  }

  addToQuotation() {
    if (!this.selectedInventory) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Item Required',
        detail: 'Please search and select an item.',
        life: 3000,
      });
      return;
    }
    if (!this.selectedSupply) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Supply Type Required',
        detail: 'Please select a supply state (Good, Semi-Damaged, or Damaged).',
        life: 3000,
      });
      return;
    }
    if (!this.quantity || this.price === null || this.price === undefined) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Missing Fields',
        detail: 'Please enter quantity and price.',
        life: 3000,
      });
      return;
    }

    const supplyLabel = this.selectedSupply === SupplyType.GOOD ? 'Good' :
                      this.selectedSupply === SupplyType.SEMI_DAMAGED ? 'Semi-Damaged' : 'Damaged';

    this.itemAdded.emit({
      variationId: this.selectedInventory.variationId,
      description: `${this.selectedInventory.variation?.name} (${supplyLabel})`,
      qty: this.quantity,
      unitPrice: this.price,
      supply: this.selectedSupply,
      total: this.total,
    });

    this.visible = false;
    this.visibleChange.emit(false);
    this.reset();
  }

  reset() {
    this.selectedInventory = null;
    this.selectedSupply = null;
    this.quantity = null;
    this.price = null;
    this.total = 0;
    this.searchQuery = '';
    this.searchResults = [];
    this.hasSearched = false;
  }
}
