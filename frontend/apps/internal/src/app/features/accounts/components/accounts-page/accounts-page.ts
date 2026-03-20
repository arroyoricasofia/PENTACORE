import { Component, inject, OnInit } from '@angular/core';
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
import { AddEmployeeDialog, EmployeeData } from '../add-employee-dialog/add-employee-dialog';
import { CreateAccountResponse } from '../../services/accounts-create-api';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { AccountsFilterModal, AccountFilter } from '../accounts-filter-modal/accounts-filter-modal';
import { AccountsStore } from '../../store/accounts.store';
import { User } from '@pentacore/models';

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
    AddEmployeeDialog,
    ToastModule,
    MessageModule,
    ConfirmDialogModule,
    AccountsFilterModal,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './accounts-page.html',
  styleUrl: './accounts-page.scss',
})
export class AccountsPage implements OnInit {
  readonly store = inject(AccountsStore);
  
  actionItems: MenuItem[] = [];
  searchQuery = '';
  searchSuggestions: string[] = [];

  showAddEmployeeDialog = false;
  dialogMode: 'create' | 'edit' = 'create';
  selectedEmployee: EmployeeData | null = null;

  showFilterDialog = false;

  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);



  ngOnInit() {
    this.store.load(this.store.apiParams());
  }

  buildActionItems(employee: User): MenuItem[] {
    const isDeactivated = !employee.isActive;
    const hasId = !!employee.id;
    return [
      {
        label: 'Edit Details',
        icon: 'pi pi-pencil',
        disabled: !hasId,
        command: () => this.editEmployee(employee),
      },
      {
        label: isDeactivated ? 'Activate' : 'Deactivate',
        icon: isDeactivated ? 'pi pi-user-plus' : 'pi pi-user-minus',
        disabled: !hasId,
        command: () => this.toggleEmployeeStatus(employee),
      },
    ];
  }

  toggleEmployeeStatus(employee: User): void {
    const isDeactivated = !employee.isActive;
    this.confirmationService.confirm({
      message: `Are you sure you want to ${isDeactivated ? 'activate' : 'deactivate'} ${employee.name}?`,
      header: isDeactivated ? 'Activate Account' : 'Deactivate Account',
      icon: isDeactivated ? 'pi pi-user-plus' : 'pi pi-user-minus',
      acceptLabel: 'Yes',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: isDeactivated ? 'p-button-success' : 'p-button-danger',
      accept: () => {
        if (isDeactivated) {
          this.store.reactivate(employee.id);
        } else {
          this.store.deactivate(employee.id);
        }
        
        this.messageService.add({
          severity: isDeactivated ? 'success' : 'warn',
          summary: isDeactivated ? 'Account Activated' : 'Account Deactivated',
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
    // Assuming roles in AccountFilter maps to number array or needs conversion
    // For now, setting status to show integration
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
    this.dialogMode = 'edit';
    this.selectedEmployee = {
      id: employee.id,
      name: employee.name ?? undefined,
      email: employee.email ?? undefined,
      role: employee.roles?.[0]?.roleName ?? undefined,
      status: employee.isActive ? 'Active' : 'Deactivated',
    };
    this.showAddEmployeeDialog = true;
  }

  onEmployeeCreated(employee: CreateAccountResponse): void {
    this.messageService.add({
      severity: 'success',
      summary: 'Account Created',
      detail: `${employee.name} has been added successfully.`,
      life: 4000,
    });
    this.store.setPage(1);
    this.store.reload();
  }

  onEmployeeUpdated(employee: CreateAccountResponse): void {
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
