import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { RefundsStore } from '../../../store/refunds.store';
import { RefundRequestStatus, RefundType, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-refunds-page',
  standalone: true,
  imports: [
    CommonModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    TableModule,
    ButtonModule,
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
  filteredSuggestions: string[] = [];

  ngOnInit() {
    this.titleService.setTitle(`Refunds | ${this.brandThemeService.companyName()}`);
    this.store.refresh();
  }

  onSearch() {
    this.store.setQuery(this.searchValue);
  }

  onSearchComplete(event: AutoCompleteCompleteEvent) {
    // This could ideally call a lightweight search API, but for now we filter locally or just use the current data
    this.filteredSuggestions = this.store
      .refunds()
      .map(r => r.order?.trackingId)
      .filter((o): o is string => !!o && o.toLowerCase().includes(event.query.toLowerCase()));
  }

  onLazyLoad(event: TableLazyLoadEvent) {
    const page = (event.first ?? 0) / (event.rows ?? 10) + 1;
    this.store.setPage(page);
    if (event.rows) {
      this.store.setPageSize(event.rows);
    }
  }

  onFilter() {
    alert('Filter panel opening...');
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
