import { Title } from '@angular/platform-browser';
import { ChangeDetectorRef, Component, inject, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TagModule } from 'primeng/tag';
import { MenuModule } from 'primeng/menu';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { TablePageEvent } from 'primeng/table';
import { FormsModule } from '@angular/forms';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';
import { CreateAccountModal, EmployeeData } from '../create-account-modal/create-account-modal';
import { Table } from 'primeng/table';
import { AccountsStore, SortByOption } from '../../store/accounts.store';
import { User, PermissionAction, Warehouse } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { Router } from '@angular/router';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { RolesApiService } from '../../../roles/services/roles-api';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';

@Component({
  selector: 'app-accounts-page',
  standalone: true,
  imports: [
    CommonModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    TagModule,
    MenuModule,
    IconFieldModule,
    InputIconModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    FormsModule,
    CreateAccountModal,
    ToastModule,
    MessageModule,
    ConfirmDialogModule,
    TooltipModule,
    SelectModule,
    MultiSelectModule
  ],
  providers: [MessageService],
  templateUrl: './accounts-page.html',
  styleUrl: './accounts-page.scss',
})
export class AccountsPage implements OnInit {
  @ViewChild(Table) accountsTable!: Table;

  private readonly titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  readonly store = inject(AccountsStore);
  private warehouseApi = inject(WarehouseApiService);
  private rolesApi = inject(RolesApiService);
  private readonly cdr = inject(ChangeDetectorRef);

  actionItems: MenuItem[] = [];
  searchQuery = '';
  searchSuggestions: string[] = [];

  showAddEmployeeDialog = false;
  dialogMode: 'create' | 'edit' = 'create';
  selectedEmployee: EmployeeData | null = null;

  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  protected authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly PermissionAction = PermissionAction;

  warehouseOptions: { label: string; value: string }[] = [];
  roleOptions: { label: string; value: string }[] = [];

  selectedWarehouse: string | null = null;
  selectedSort: SortByOption | null = null;
  selectedRoles: string[] = [];
  selectedStatus: string | null = null;

  readonly sortOptions = [
    { label: 'Name (A-Z)', value: 'name_asc' },
    { label: 'Name (Z-A)', value: 'name_desc' },
    { label: 'Date Created (Newest)', value: 'date_desc' },
    { label: 'Date Created (Oldest)', value: 'date_asc' },
    { label: 'Last Login (Recent)', value: 'login_desc' },
  ];

  readonly statusOptions = [
    { label: 'Active', value: 'active' },
    { label: 'Inactive', value: 'inactive' },
    { label: 'Deactivated', value: 'deactivated' },
  ];

  ngOnInit() {
    this.titleService.setTitle(`Accounts | ${this.brandThemeService.companyName()}`);
    this.loadWarehouses();
    this.loadRoles();
    this.store.load(this.store.apiParams);
  }

  loadWarehouses(): void {
    const warehouses$ = this.authService.hasPermission(PermissionAction.WAREHOUSE_READ)
      ? this.warehouseApi.getAll()
      : this.warehouseApi.getMyWarehouses();

    warehouses$.subscribe({
      next: (res: Warehouse[] | { data: Warehouse[] }) => {
        const list: Warehouse[] = Array.isArray(res) ? res : (res?.data ?? []);
        this.warehouseOptions = list.map(w => ({ label: w.name, value: w.id }));
        this.cdr.detectChanges();
      },
    });
  }

  loadRoles(): void {
    this.rolesApi.getNames().subscribe({
      next: roles => {
        this.roleOptions = roles.map(r => ({ label: r.roleName, value: r.slug ?? r.roleName }));
        this.cdr.detectChanges();
      },
      error: () => {
        this.roleOptions = [];
        this.cdr.detectChanges();
      },
    });
  }

  onSortChange(sortBy: SortByOption | null): void {
    this.selectedSort = sortBy;
    this.store.setSortBy(sortBy);
  }

  onRoleFilterChange(roles: string[] | null | undefined): void {
    const roleArray = Array.isArray(roles) ? roles : [];
    this.selectedRoles = roleArray;
    this.store.setRole(roleArray);
  }

  onStatusFilterChange(status: string | null): void {
    this.selectedStatus = status;
    this.store.setStatus(status);
  }

  onWarehouseFilterChange(warehouseId: string | null): void {
    this.selectedWarehouse = warehouseId;
    this.store.setWarehouses(warehouseId ? [warehouseId] : []);
  }

  buildActionItems(employee: User): MenuItem[] {
    const isActive = employee.isActive;
    return [
      {
        label: 'Edit Details',
        icon: 'pi pi-pencil',
        command: () => this.editEmployee(employee),
      },
      {
        label: isActive ? 'Deactivate' : 'Activate',
        icon: isActive ? 'pi pi-user-minus' : 'pi pi-user-plus',
        command: () => this.toggleEmployeeStatus(employee),
      },
    ];
  }

  toggleEmployeeStatus(employee: User): void {
    const isActive = employee.isActive;
    const actionLabel = isActive ? 'Deactivate' : 'Activate';

    this.confirmationService.confirm({
      message: isActive
        ? `Are you sure you want to deactivate ${employee.name}? They will no longer be able to log in to the portal.`
        : `Are you sure you want to activate ${employee.name}?`,
      header: `${actionLabel} Account`,
      icon: isActive ? 'pi pi-user-minus' : 'pi pi-user-plus',
      acceptLabel: 'Yes',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: isActive ? 'p-button-danger' : 'p-button-success',
      accept: () => {
        if (isActive) {
          this.store.deactivate(employee.id);
        } else {
          this.store.activate(employee.id);
        }

        this.messageService.add({
          severity: isActive ? 'warn' : 'success',
          summary: `Account ${actionLabel}d`,
          detail: `${employee.name} status update initiated.`,
          life: 4000,
        });
      },
    });
  }

  onRefresh(): void {
    this.store.reload();
  }

  onSearch(event: AutoCompleteCompleteEvent): void {
    this.store.setSearch(event.query);
  }

  applyFilters(): void {
    this.store.setSearch(this.searchQuery);
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.store.setSearch('');
  }

  onPageChange(event: TablePageEvent): void {
    const rows = event.rows ?? 20;
    const first = event.first ?? 0;
    const pageIndex = Math.floor(first / rows);

    this.store.setPage(pageIndex + 1);
    this.store.setPageSize(rows);
  }

  onCreateEmployees(): void {
    this.dialogMode = 'create';
    this.selectedEmployee = null;
    this.showAddEmployeeDialog = true;
  }

  editEmployee(employee: User): void {
    this.router.navigate(['/accounts/edit', employee.id]);
  }

  onEmployeeCreated(employee: User): void {
    this.messageService.add({
      severity: 'success',
      summary: 'Account Created',
      detail: `${employee.name} has been added successfully.`,
      life: 4000,
    });

    // Clear filters to ensure the new account is visible
    this.searchQuery = '';
    this.selectedWarehouse = null;
    this.selectedSort = null;
    this.selectedRoles = [];
    this.selectedStatus = null;
    this.store.setSearch('');
    this.store.setStatus(null);
    this.store.setRole([]);
    this.store.setScope(null);
    this.store.setWarehouses([]);

    this.store.setPage(1);
    this.store.reload();

    // Reset PrimeNG table's internal pagination state
    if (this.accountsTable) {
      this.accountsTable.first = 0;
    }
  }

  onEmployeeUpdated(employee: User): void {
    this.messageService.add({
      severity: 'success',
      summary: 'Account Updated',
      detail: `${employee.name} has been updated successfully.`,
      life: 4000,
    });
    this.store.reload();
  }

  getStatusStyle(isActive: boolean): Record<string, string> {
    const baseStyle = {
      fontSize: '0.75rem',
      padding: '0.35rem 0.75rem',
      borderRadius: '1rem',
      fontWeight: '500',
    };
    if (isActive) {
      return { ...baseStyle, backgroundColor: '#cbffde', color: '#15845d', border: 'none' };
    } else {
      return { ...baseStyle, backgroundColor: '#ffc4c4', color: '#b91c1c', border: 'none' };
    }
  }
}
