import { Title } from '@angular/platform-browser';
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
import { FormsModule } from '@angular/forms';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { AccountsFilterModal, AccountFilter } from '../accounts-filter-modal/accounts-filter-modal';
import { NewEmployeeForm, CreateAccountModal } from '../create-account-modal/create-account-modal';

type EmployeeStatus = 'Active' | 'Inactive' | 'Deactivated';

interface Employee {
  name: string;
  email: string;
  role: string;
  contactNumber: string;
  status: EmployeeStatus;
  lastLogin: string;
}

@Component({
  selector: 'app-accounts-page',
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
    ToastModule,
    ConfirmDialogModule,
    AccountsFilterModal,
    CreateAccountModal,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './accounts-page.html',
  styleUrl: './accounts-page.scss',
})
export class AccountsPage implements OnInit {
  private titleService = inject(Title);

  employees: Employee[] = [];
  filteredEmployees: Employee[] = [];
  actionItems: MenuItem[] = [];

  searchQuery = '';
  searchSuggestions: string[] = [];

  showAddEmployeeDialog = false;
  dialogMode: 'create' | 'edit' = 'create';
  selectedEmployee: Employee | null = null;

  showFilterDialog = false;

  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);

  ngOnInit() {
    this.titleService.setTitle('Accounts | Pentacore');
    const statuses: EmployeeStatus[] = ['Active', 'Inactive', 'Deactivated'];

    const roles = ['Sales Manager', 'Admin', 'Assistant Admin', 'Owner', 'System Admin'];

    this.employees = Array.from({ length: 20 }).map((_, i) => ({
      name: `Employee Name ${i + 1}`,
      email: `user${i + 1}@pentacore.com`,
      role: roles[i % roles.length],
      contactNumber: `+63 9${String(100000000 + i).slice(1)}`,
      status: statuses[i % 3],
      lastLogin: i % 2 === 1 ? 'N/A' : '2026-02-17 10:00 AM',
    }));

    this.filteredEmployees = [...this.employees];
  }

  buildActionItems(employee: Employee): MenuItem[] {
    const isDeactivated = employee.status === 'Deactivated';
    return [
      {
        label: 'Edit Account',
        command: () => this.editEmployee(employee),
      },
      {
        label: isDeactivated ? 'Activate' : 'Deactivate',
        command: () => this.toggleEmployeeStatus(employee),
      },
    ];
  }

  toggleEmployeeStatus(employee: Employee): void {
    const isDeactivated = employee.status === 'Deactivated';
    this.confirmationService.confirm({
      message: `Are you sure you want to ${isDeactivated ? 'activate' : 'deactivate'} ${employee.name}?`,
      header: isDeactivated ? 'Activate Account' : 'Deactivate Account',
      icon: isDeactivated ? 'pi pi-user-plus' : 'pi pi-user-minus',
      acceptLabel: 'Yes',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        employee.status = isDeactivated ? 'Active' : 'Deactivated';
        this.messageService.add({
          severity: isDeactivated ? 'success' : 'warn',
          summary: isDeactivated ? 'Account Activated' : 'Account Deactivated',
          detail: `${employee.name} has been ${isDeactivated ? 'activated' : 'deactivated'}.`,
          life: 4000,
        });
      },
    });
  }

  onSearch(event: AutoCompleteCompleteEvent): void {
    const query = event.query.toLowerCase();
    this.searchSuggestions = [
      ...new Set(
        this.employees
          .filter(
            e =>
              e.name.toLowerCase().includes(query) ||
              e.email.toLowerCase().includes(query) ||
              e.role.toLowerCase().includes(query)
          )
          .map(e => e.name)
      ),
    ];
  }

  applyFilters(): void {
    const q = this.searchQuery.toLowerCase();
    this.filteredEmployees = q
      ? this.employees.filter(
          e =>
            e.name.toLowerCase().includes(q) ||
            e.email.toLowerCase().includes(q) ||
            e.role.toLowerCase().includes(q)
        )
      : [...this.employees];
  }

  onOpenFilter(): void {
    this.showFilterDialog = true;
  }

  onFilterApplied(filter: AccountFilter): void {
    let result = [...this.employees];

    if (filter.roles.length) {
      result = result.filter(e => filter.roles.includes(e.role));
    }
    if (filter.accountStatus) {
      result = result.filter(e => e.status === filter.accountStatus);
    }
    if (filter.sortBy === 'name_asc') result.sort((a, b) => a.name.localeCompare(b.name));
    if (filter.sortBy === 'name_desc') result.sort((a, b) => b.name.localeCompare(a.name));

    this.filteredEmployees = result;
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.applyFilters();
  }

  onCreateEmployees(): void {
    this.dialogMode = 'create';
    this.selectedEmployee = null;
    this.showAddEmployeeDialog = true;
  }

  editEmployee(employee: Employee): void {
    this.dialogMode = 'edit';
    this.selectedEmployee = employee;
    this.showAddEmployeeDialog = true;
  }

  deactivateEmployee(employee: Employee): void {
    console.log('Deactivate', employee);
  }

  onEmployeeCreated(employee: NewEmployeeForm): void {
    this.messageService.add({
      severity: 'success',
      summary: 'Account Created',
      detail: `${employee.fullName} has been added successfully.`,
      life: 4000,
    });
  }

  onEmployeeUpdated(employee: NewEmployeeForm): void {
    this.messageService.add({
      severity: 'success',
      summary: 'Account Updated',
      detail: `${employee.fullName} has been updated successfully.`,
      life: 4000,
    });
  }

  getStatusStyle(status: string): Record<string, string> {
    const baseStyle = {
      fontSize: '0.75rem',
      padding: '0.35rem 0.75rem',
      borderRadius: '1rem',
      fontWeight: '500',
    };
    switch (status) {
      case 'Active':
        return { ...baseStyle, backgroundColor: '#cbffde', color: '#15845d', border: 'none' };
      case 'Inactive':
        return { ...baseStyle, backgroundColor: '#EEF7FF', color: '#a9a9a9', border: 'none' };
      case 'Deactivated':
        return { ...baseStyle, backgroundColor: '#ffc4c4', color: '#b91c1c', border: 'none' };
      default:
        return baseStyle;
    }
  }
}
