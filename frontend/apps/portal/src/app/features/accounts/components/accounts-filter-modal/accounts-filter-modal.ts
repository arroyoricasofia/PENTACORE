import { Title } from '@angular/platform-browser';
import { Component, EventEmitter, Input, Output, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { CheckboxModule } from 'primeng/checkbox';
import { FormsModule } from '@angular/forms';

export interface AccountFilter {
  sortBy: string | null;
  roles: string[];
  accountStatus: string | null;
  dateCreatedStart: string | null;
  dateCreatedEnd: string | null;
  lastLoginStart: string | null;
  lastLoginEnd: string | null;
}
@Component({
  selector: 'app-accounts-filter-modal',
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    SelectModule,
    InputTextModule,
    CheckboxModule,
  ],
  templateUrl: './accounts-filter-modal.html',
  styleUrl: './accounts-filter-modal.scss',
})
export class AccountsFilterModal implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Accounts | Pentacore');
  }

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() filterApplied = new EventEmitter<AccountFilter>();

  sortOptions = [
    { label: 'Name (A-Z)', value: 'name_asc' },
    { label: 'Name (Z-A)', value: 'name_desc' },
    { label: 'Date Added (Newest)', value: 'date_desc' },
    { label: 'Date Added (Oldest)', value: 'date_asc' },
  ];

  statusOptions = [
    { label: 'Active', value: 'Active' },
    { label: 'Inactive', value: 'Inactive' },
    { label: 'Deactivated', value: 'Deactivated' },
  ];

  roleOptions = ['Admin', 'Assistant Admin', 'Warehouse Operator', 'Sales Manager'];

  // Filter state
  sortBy: string | null = null;
  selectedRoles: string[] = [];
  accountStatus: string | null = null;
  dateCreatedStart: string | null = null;
  dateCreatedEnd: string | null = null;
  lastLoginStart: string | null = null;
  lastLoginEnd: string | null = null;

  onReset(): void {
    this.sortBy = null;
    this.selectedRoles = [];
    this.accountStatus = null;
    this.dateCreatedStart = null;
    this.dateCreatedEnd = null;
    this.lastLoginStart = null;
    this.lastLoginEnd = null;
  }

  onApply(): void {
    this.filterApplied.emit({
      sortBy: this.sortBy,
      roles: this.selectedRoles,
      accountStatus: this.accountStatus,
      dateCreatedStart: this.dateCreatedStart,
      dateCreatedEnd: this.dateCreatedEnd,
      lastLoginStart: this.lastLoginStart,
      lastLoginEnd: this.lastLoginEnd,
    });
    this.onClose();
  }

  onClose(): void {
    this.visible = false;
    this.visibleChange.emit(false);
  }
}
