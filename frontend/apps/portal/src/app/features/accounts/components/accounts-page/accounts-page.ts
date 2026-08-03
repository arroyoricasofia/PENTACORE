import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, ViewChild } from '@angular/core';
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
import { AccountsFilterModal, AccountFilter } from '../accounts-filter-modal/accounts-filter-modal';
import { CreateAccountModal, EmployeeData } from '../create-account-modal/create-account-modal';
import { Table } from 'primeng/table';
import { AccountsStore } from '../../store/accounts.store';
import { User, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { Router } from '@angular/router';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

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
    AccountsFilterModal,
    TooltipModule,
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

  actionItems: MenuItem[] = [];
  searchQuery = '';
  searchSuggestions: string[] = [];

  showAddEmployeeDialog = false;
  dialogMode: 'create' | 'edit' = 'create';
  selectedEmployee: EmployeeData | null = null;

  showFilterDialog = false;

  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  protected authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly PermissionAction = PermissionAction;

  ngOnInit() {
    this.titleService.setTitle(`Accounts | ${this.brandThemeService.companyName()}`);
    this.store.load(this.store.apiParams);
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

  onSearch(event: AutoCompleteCompleteEvent): void {
    this.store.setSearch(event.query);
  }

  applyFilters(): void {
    this.store.setSearch(this.searchQuery);
  }

  onOpenFilter(): void {
    this.showFilterDialog = true;
  }

  onFilterApplied(filter: AccountFilter): void {
    this.store.setStatus(filter.accountStatus);
    this.store.setRole(filter.roles);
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
