import { Component, inject, OnInit, ChangeDetectorRef, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { Title } from '@angular/platform-browser';
import { Router, ActivatedRoute } from '@angular/router';
import { ReturnsApiService } from '../../services/returns-api.service';
import { RefundRequest, Meta, RefundRequestStatus } from '@pentacore/models';

@Component({
  selector: 'app-returns-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, TagModule],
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

  refundRequests: RefundRequest[] = [];
  meta: Meta | null = null;
  loading = true;

  ngOnInit() {
    this.titleService.setTitle('Returns & Exchanges');
    if (isPlatformBrowser(this.platformId)) {
      this.fetchReturns();
    }
  }

  fetchReturns(page = 1) {
    this.loading = true;
    this.returnsApi.getReturns({ page }).subscribe({
      next: (response) => {
        this.refundRequests = response.data;
        this.meta = response.meta;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Failed to fetch return requests', err);
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  getStatusSeverity(status: RefundRequestStatus): "success" | "info" | "warn" | "danger" | "secondary" {
    switch (status) {
      case RefundRequestStatus.APPROVED: return 'success';
      case RefundRequestStatus.PENDING: return 'warn';
      case RefundRequestStatus.REJECTED: return 'danger';
      case RefundRequestStatus.COMPLETED: return 'info';
      default: return 'secondary';
    }
  }

  viewDetails(id: number) {
    this.router.navigate([id, 'details'], { relativeTo: this.route });
  }

  formatId(id: number): string {
    return `REQ-${String(id).padStart(6, '0')}`;
  }
}
