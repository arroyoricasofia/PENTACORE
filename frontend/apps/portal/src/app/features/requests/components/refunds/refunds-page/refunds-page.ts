import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';
import { DatePickerModule } from 'primeng/datepicker';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { RefundsStore } from '../../../store/refunds.store';
import { RefundRequestStatus, RefundType, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-refunds-page',
  standalone: true,
  imports: [
    CommonModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    TableModule,
    ButtonModule,
    SelectModule,
    MultiSelectModule,
    DatePickerModule,
    FormsModule,
  ],
  templateUrl: './refunds-page.html',
  styleUrl: './refunds-page.scss',
})
export class RefundsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;
  readonly store = inject(RefundsStore);

  searchValue = '';
  dateRange: (Date | null)[] | null = null;
  selectedType: RefundType | null = null;
  selectedStatuses: RefundRequestStatus[] = [];

  readonly typeOptions = [
    { label: 'Full Refund', value: RefundType.FULL },
    { label: 'Partial Refund', value: RefundType.PARTIAL },
  ];

  readonly statusOptions = [
    { label: 'Pending', value: RefundRequestStatus.PENDING },
    { label: 'Under Review', value: RefundRequestStatus.UNDER_REVIEW },
    { label: 'Approved', value: RefundRequestStatus.APPROVED },
    { label: 'Awaiting Return', value: RefundRequestStatus.AWAITING_RETURN },
    { label: 'Awaiting Payout', value: RefundRequestStatus.AWAITING_PAYOUT },
    { label: 'Completed', value: RefundRequestStatus.COMPLETED },
    { label: 'Rejected', value: RefundRequestStatus.REJECTED },
  ];

  ngOnInit() {
    this.titleService.setTitle(`Refunds | ${this.brandThemeService.companyName()}`);
    // Note: no store.refresh() here — withHooks.onInit already triggers the initial load
  }

  onSearchInput(): void {
    this.store.setQuery(this.searchValue);
  }

  onSearchClear(): void {
    this.searchValue = '';
    this.store.setQuery('');
  }

  onTypeChange(): void {
    this.store.setType(this.selectedType);
  }

  onStatusChange(): void {
    this.store.setStatus(this.selectedStatuses);
  }

  onDateRangeChange(range: (Date | null)[] | null): void {
    this.dateRange = range;
    const from = Array.isArray(range) && range[0] ? range[0].toISOString() : null;
    const to = Array.isArray(range) && range[1] ? range[1].toISOString() : null;

    this.store.setFrom(from);
    this.store.setTo(to);
  }

  hasActiveFilters(): boolean {
    const hasDate = Array.isArray(this.dateRange) && (!!this.dateRange[0] || !!this.dateRange[1]);
    return !!(
      this.searchValue ||
      hasDate ||
      this.selectedType ||
      this.selectedStatuses.length
    );
  }

  clearFilters(): void {
    this.searchValue = '';
    this.dateRange = null;
    this.selectedType = null;
    this.selectedStatuses = [];
    this.store.clearFilters();
  }

  onLazyLoad(event: TableLazyLoadEvent) {
    const page = (event.first ?? 0) / (event.rows ?? 10) + 1;
    this.store.setPage(page);
    if (event.rows) {
      this.store.setPageSize(event.rows);
    }
  }

  viewDetails(requestId: string) {
    this.router.navigate(['requests/refunds', requestId]);
  }

  getTypeLabel(type: string): string {
    return type === RefundType.FULL ? 'Full Refund' : 'Partial Refund';
  }

  getTypeClass(type: string): string {
    switch (type) {
      case RefundType.PARTIAL:
        return 'badge-partial';
      case RefundType.FULL:
        return 'badge-full';
      default:
        return '';
    }
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case RefundRequestStatus.PENDING:
        return 'Pending';
      case RefundRequestStatus.UNDER_REVIEW:
        return 'Under Review';
      case RefundRequestStatus.AWAITING_RETURN:
        return 'Awaiting Return';
      case RefundRequestStatus.AWAITING_PAYOUT:
        return 'Awaiting Payout';
      case RefundRequestStatus.APPROVED:
        return 'Accepted';
      case RefundRequestStatus.REJECTED:
        return 'Rejected';
      case RefundRequestStatus.COMPLETED:
        return 'Completed';
      default:
        return status;
    }
  }

  getStatusClass(status: string): string {
    switch (status) {
      case RefundRequestStatus.PENDING:
      case RefundRequestStatus.UNDER_REVIEW:
        return 'badge-pending';
      case RefundRequestStatus.AWAITING_RETURN:
        return 'badge-awaiting';
      case RefundRequestStatus.AWAITING_PAYOUT:
        return 'badge-payout';
      case RefundRequestStatus.APPROVED:
        return 'badge-accepted';
      case RefundRequestStatus.COMPLETED:
        return 'badge-completed';
      case RefundRequestStatus.REJECTED:
        return 'badge-rejected';
      default:
        return '';
    }
  }
}
