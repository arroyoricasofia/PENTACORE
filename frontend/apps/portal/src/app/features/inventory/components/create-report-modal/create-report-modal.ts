import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { DatePickerModule } from 'primeng/datepicker';
import { TreeSelectModule } from 'primeng/treeselect';
import { InputTextModule } from 'primeng/inputtext';
import { TreeNode } from 'primeng/api';
import { type StockMovementReportParamsRaw } from '@pentacore/validators';
import { CategoriesStore } from '../../../categories/categories/categories-store';
import { AuthService } from '../../../../core/services/auth-service';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import {
  PermissionAction,
  type InventoryReportTimeframePreset,
} from '@pentacore/models';

export interface GenerateReportEvent {
  format: 'pdf' | 'csv';
  params: Partial<StockMovementReportParamsRaw>;
}

@Component({
  selector: 'app-create-report-modal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    SelectModule,
    SelectButtonModule,
    DatePickerModule,
    TreeSelectModule,
    InputTextModule,
  ],
  templateUrl: './create-report-modal.html',
  styleUrl: './create-report-modal.scss',
})
export class CreateReportModal implements OnInit, OnChanges {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();

  @Input() reportType: 'inventory' | 'movements' = 'inventory';
  @Input() currentWarehouseId: string | null = null;
  @Input() warehouses: { id: string; name: string }[] = [];

  @Output() generateReport = new EventEmitter<GenerateReportEvent>();

  protected categoriesStore = inject(CategoriesStore);
  protected auth = inject(AuthService);
  private warehouseApi = inject(WarehouseApiService);
  private accountsApi = inject(AccountsApiService);

  format: 'pdf' | 'csv' = 'pdf';
  preset: InventoryReportTimeframePreset = 'custom';
  selectedWarehouseId = 'all';
  selectedSupervisorId: string | null = null;
  supervisorOptions = signal<{ label: string; value: string }[]>([]);
  isLoadingSupervisors = signal<boolean>(false);
  selectedTransactionType = 'all';
  selectedCategoryNode: TreeNode | null = null;
  searchQuery = '';
  customStartDate: Date | null = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  customEndDate: Date | null = new Date();
  readonly today: Date = new Date();

  readonly transactionTypeOptions = [
    { label: 'All Movement Types', value: 'all' },
    { label: 'Purchases & Receipts', value: 'PURCHASE' },
    { label: 'Sales & Outbound', value: 'SALE' },
    { label: 'Customer Returns', value: 'RETURN' },
    { label: 'Transfers', value: 'TRANSFER' },
    { label: 'Inventory Adjustments', value: 'ADJUSTMENT' },
  ];

  get maxStartDate(): Date {
    if (this.customEndDate && this.customEndDate < this.today) {
      return this.customEndDate;
    }
    return this.today;
  }

  get minEndDate(): Date | null {
    return this.customStartDate;
  }

  get isDateRangeValid(): boolean {
    if (!this.customStartDate || !this.customEndDate) return false;
    const start = new Date(this.customStartDate).setHours(0, 0, 0, 0);
    const end = new Date(this.customEndDate).setHours(0, 0, 0, 0);
    const todayEnd = new Date(this.today).setHours(23, 59, 59, 999);
    return start <= end && start <= todayEnd && end <= todayEnd;
  }

  get isSupervisorValid(): boolean {
    if (this.format === 'pdf' && this.selectedWarehouseId && this.selectedWarehouseId !== 'all') {
      return !!this.selectedSupervisorId;
    }
    return true;
  }

  get isFormValid(): boolean {
    return this.isDateRangeValid && this.isSupervisorValid;
  }

  onStartDateChange(date: Date | null): void {
    this.customStartDate = date;
    if (date && date > this.today) {
      this.customStartDate = this.today;
    }
    if (this.customStartDate && this.customEndDate && this.customEndDate < this.customStartDate) {
      this.customEndDate = this.customStartDate;
    }
  }

  onEndDateChange(date: Date | null): void {
    this.customEndDate = date;
    if (date && date > this.today) {
      this.customEndDate = this.today;
    }
    if (this.customStartDate && this.customEndDate && this.customEndDate < this.customStartDate) {
      this.customEndDate = this.customStartDate;
    }
  }

  onWarehouseChange(warehouseId: string): void {
    this.selectedWarehouseId = warehouseId;
    this.selectedSupervisorId = null;
    if (warehouseId && warehouseId !== 'all') {
      this.loadSupervisorsForWarehouse(warehouseId);
    } else {
      this.supervisorOptions.set([]);
    }
  }

  loadSupervisorsForWarehouse(warehouseId: string): void {
    this.isLoadingSupervisors.set(true);
    this.supervisorOptions.set([]);

    this.accountsApi
      .getAccounts({
        role: ['warehouse-supervisor'],
        warehouses: [warehouseId],
        pageSize: 100,
        page: 1,
      })
      .subscribe({
        next: (res) => {
          const list = (res.data ?? []).map((u) => ({
            label: u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
            value: u.id!,
          }));
          this.supervisorOptions.set(list);
          this.isLoadingSupervisors.set(false);

          if (this.selectedSupervisorId && !list.some((s) => s.value === this.selectedSupervisorId)) {
            this.selectedSupervisorId = null;
          } else if (!this.selectedSupervisorId && list.length === 1) {
            this.selectedSupervisorId = list[0].value;
          }
        },
        error: (err) => {
          console.error('CreateReportModal: Failed to load warehouse supervisors', err);
          this.supervisorOptions.set([]);
          this.isLoadingSupervisors.set(false);
        },
      });
  }

  availableWarehouses = signal<{ id: string; name: string }[]>([]);

  readonly formatOptions = [
    { label: 'PDF Document (.pdf)', value: 'pdf', icon: 'pi pi-file-pdf' },
    { label: 'CSV Spreadsheet (.csv)', value: 'csv', icon: 'pi pi-file-excel' },
  ];

  ngOnInit(): void {
    this.categoriesStore.loadAll();
    this.loadWarehouses();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible'] && this.visible) {
      if (!this.customStartDate || !this.customEndDate) {
        this.resetDateRange();
      }
      if (this.selectedWarehouseId && this.selectedWarehouseId !== 'all') {
        this.loadSupervisorsForWarehouse(this.selectedWarehouseId);
      }
    }
    if (changes['currentWarehouseId'] && this.currentWarehouseId) {
      this.selectedWarehouseId = this.currentWarehouseId;
      if (this.selectedWarehouseId && this.selectedWarehouseId !== 'all') {
        this.loadSupervisorsForWarehouse(this.selectedWarehouseId);
      }
    }
    if (changes['warehouses'] && this.warehouses?.length > 0) {
      this.updateWarehouseList(this.warehouses);
    }
  }

  private resetDateRange(): void {
    const now = new Date();
    this.customStartDate = new Date(now.getFullYear(), now.getMonth(), 1);
    this.customEndDate = new Date();
  }

  private loadWarehouses(): void {
    if (this.warehouses && this.warehouses.length > 0) {
      this.updateWarehouseList(this.warehouses);
      return;
    }

    const hasFullAccess = this.auth.hasPermission(PermissionAction.WAREHOUSE_READ);
    const request$ = hasFullAccess
      ? this.warehouseApi.getAll()
      : this.warehouseApi.getMyWarehouses();

    request$.subscribe({
      next: (list) => {
        const mapped = list.map((w) => ({ id: w.id, name: w.name }));
        this.updateWarehouseList(mapped);
      },
      error: (err) => console.error('CreateReportModal: Failed to load warehouses', err),
    });
  }

  private updateWarehouseList(list: { id: string; name: string }[]): void {
    const isRestricted = this.auth.isWarehouseRestricted();
    const options: { id: string; name: string }[] = [];

    if (!isRestricted) {
      options.push({ id: 'all', name: 'All Warehouses' });
    }

    options.push(...list);
    this.availableWarehouses.set(options);

    if (this.currentWarehouseId && options.some((w) => w.id === this.currentWarehouseId)) {
      this.selectedWarehouseId = this.currentWarehouseId;
    } else if (options.length > 0) {
      this.selectedWarehouseId = options[0].id;
    }

    if (this.selectedWarehouseId && this.selectedWarehouseId !== 'all') {
      this.loadSupervisorsForWarehouse(this.selectedWarehouseId);
    } else {
      this.supervisorOptions.set([]);
      this.selectedSupervisorId = null;
    }
  }

  onClose(): void {
    this.visibleChange.emit(false);
  }

  onGenerate(): void {
    if (!this.isFormValid) {
      return;
    }

    let categoryId: number | undefined;
    let subCategoryId: number | undefined;

    if (this.selectedCategoryNode) {
      const key = String(this.selectedCategoryNode.key || '');
      if (key.startsWith('sub_')) {
        subCategoryId = Number(key.replace('sub_', ''));
      } else if (key.startsWith('cat_')) {
        categoryId = Number(key.replace('cat_', ''));
      } else if (this.selectedCategoryNode.data?.id) {
        categoryId = Number(this.selectedCategoryNode.data.id);
      }
    }

    const params: Partial<StockMovementReportParamsRaw> = {
      preset: 'custom',
      warehouseId: this.selectedWarehouseId || 'all',
      ...(this.selectedWarehouseId !== 'all' && this.selectedSupervisorId
        ? { supervisorId: this.selectedSupervisorId }
        : {}),
      ...(this.customStartDate ? { startDate: this.customStartDate.toISOString() } : {}),
      ...(this.customEndDate ? { endDate: this.customEndDate.toISOString() } : {}),
      ...(this.reportType === 'movements' && this.selectedTransactionType !== 'all'
        ? { transactionType: this.selectedTransactionType as StockMovementReportParamsRaw['transactionType'] }
        : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(subCategoryId ? { subCategoryId } : {}),
      ...(this.searchQuery?.trim() ? { search: this.searchQuery.trim() } : {}),
    };

    this.generateReport.emit({
      format: this.format,
      params,
    });

    this.onClose();
  }
}
