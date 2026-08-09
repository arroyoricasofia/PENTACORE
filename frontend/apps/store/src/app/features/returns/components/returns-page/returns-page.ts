import { Component, inject, OnInit, ChangeDetectorRef, PLATFORM_ID, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { InputTextModule } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { Title } from '@angular/platform-browser';
import { Router, ActivatedRoute } from '@angular/router';
import { ReturnsApiService } from '../../services/returns-api.service';
import { RefundRequest, Meta, RefundRequestStatus } from '@pentacore/models';
import { MessageService } from 'primeng/api';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-returns-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, TagModule, ReactiveFormsModule, InputTextModule, Select, IconFieldModule, InputIconModule],
  templateUrl: './returns-page.html',
  styleUrl: './returns-page.scss',
})
export class ReturnsPage implements OnInit {
  private titleService = inject(Title);
  public router = inject(Router);
  private route = inject(ActivatedRoute);
  private returnsApi = inject(ReturnsApiService);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);
  private fb = inject(FormBuilder);
  private messageService = inject(MessageService);
  protected brandThemeService = inject(BrandThemeService);
  protected getImageUrl = getImageUrl;

  refundRequests: RefundRequest[] = [];
  meta: Meta | null = null;
  loading = true;
  showFilters = signal(false);

  filterForm: FormGroup = this.fb.group({
    query: ['', [Validators.maxLength(100)]],
    status: [null],
  });

  statusOptions = [
    { label: 'All Statuses', value: null },
    { label: 'Pending', value: RefundRequestStatus.PENDING },
    { label: 'Approved', value: RefundRequestStatus.APPROVED },
    { label: 'Rejected', value: RefundRequestStatus.REJECTED },
    { label: 'Completed', value: RefundRequestStatus.COMPLETED },
  ];

  ngOnInit() {
    this.titleService.setTitle(`Returns & Exchanges | ${this.brandThemeService.companyName()}`);
    if (isPlatformBrowser(this.platformId)) {
      this.fetchReturns();
    }
  }

  fetchReturns(page = 1) {
    this.loading = true;
    const filters = this.filterForm.value;

    this.returnsApi
      .getReturns({
        page,
        query: filters.query || undefined,
        status: filters.status || undefined,
      })
      .subscribe({
        next: response => {
          this.refundRequests = response.data;
          this.meta = response.meta;
          this.loading = false;
          this.cdr.markForCheck();
        },
        error: err => {
          console.error('Failed to fetch return requests', err);
          this.loading = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Returns Unavailable',
            detail: err.error?.message || 'Unable to load your return requests right now.',
          });
          this.cdr.markForCheck();
        },
      });
  }

  toggleFilters() {
    this.showFilters.update(v => !v);
  }

  onFilter() {
    this.fetchReturns(1);
  }

  clearFilters() {
    this.filterForm.reset();
    this.fetchReturns(1);
  }

  getStatusSeverity(status: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    const s = status?.toLowerCase() || '';
    if (s === 'approved' || s === 'completed') return 'success';
    if (s === 'pending' || s === 'under_review') return 'warn';
    if (s === 'awaiting_return' || s === 'awaiting_payout') return 'info';
    if (s === 'rejected') return 'danger';
    return 'secondary';
  }

  formatStatus(status: string): string {
    if (!status) return '';
    return status
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.toLowerCase().slice(1))
      .join(' ');
  }

  getStatusClass(status: string): string {
    const s = status?.toLowerCase() || '';
    if (s === 'approved' || s === 'completed') return 'approved';
    if (s === 'pending' || s === 'under_review') return 'ongoing';
    if (s === 'awaiting_return' || s === 'awaiting_payout') return 'ongoing';
    if (s === 'rejected') return 'rejected';
    return 'ongoing';
  }

  viewDetails(id: number) {
    this.router.navigate([id, 'details'], { relativeTo: this.route });
  }

  formatId(id: number): string {
    return `REQ-${String(id).padStart(6, '0')}`;
  }
}
