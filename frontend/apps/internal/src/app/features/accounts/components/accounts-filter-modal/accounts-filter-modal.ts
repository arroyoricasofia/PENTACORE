import { Component, inject, model, OnInit, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { DividerModule } from 'primeng/divider';
import { DatePickerModule } from 'primeng/datepicker';
import { RolesApiService } from '../../../roles/services/roles-api';
import { Role } from '@pentacore/models';
export interface AccountFilter {
  sortBy: string | null;
  roles: string[];
  accountStatus: string | null;
  dateCreatedStart: Date | null;
  dateCreatedEnd: Date | null;
  lastLoginStart: Date | null;
  lastLoginEnd: Date | null;
}
@Component({
  selector: 'app-accounts-filter-modal',
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    SelectModule,
    CheckboxModule,
    DatePickerModule,
    DividerModule,
  ],
  templateUrl: './accounts-filter-modal.html',
  styleUrl: './accounts-filter-modal.scss',
})
export class AccountsFilterModal implements OnInit {
  private readonly rolesApi = inject(RolesApiService);

  visible = model<boolean>(false);
  filterApplied = output<AccountFilter>();

  filter: AccountFilter = this.emptyFilter();

  readonly sortOptions = [
    { label: 'Name (A-Z)', value: 'name_asc' },
    { label: 'Name (Z-A)', value: 'name_desc' },
    { label: 'Date Created (Newest)', value: 'date_desc' },
    { label: 'Date Created (Oldest)', value: 'date_asc' },
    { label: 'Last Login (Recent)', value: 'login_desc' },
  ];

  roleOptions: { label: string; value: string }[] = [];

  ngOnInit(): void {
    this.rolesApi.getAll().subscribe({
      next: (roles: Role[]) => {
        setTimeout(() => {
          this.roleOptions = roles.map(r => ({ label: r.roleName, value: r.slug ?? r.roleName }));
        });
      },
      error: () => {
        setTimeout(() => {
          this.roleOptions = [];
        });
      },
    });
  }

  readonly statusOptions = [
    { label: 'Active', value: 'Active' },
    { label: 'Inactive', value: 'Inactive' },
    { label: 'Deactivated', value: 'Deactivated' },
  ];

  onApply(): void {
    this.filterApplied.emit({ ...this.filter });
    this.visible.set(false);
  }

  onReset(): void {
    this.filter = this.emptyFilter();
  }

  onClose(): void {
    this.visible.set(false);
  }

  private emptyFilter(): AccountFilter {
    return {
      sortBy: null,
      roles: [],
      accountStatus: null,
      dateCreatedStart: null,
      dateCreatedEnd: null,
      lastLoginStart: null,
      lastLoginEnd: null,
    };
  }
}
