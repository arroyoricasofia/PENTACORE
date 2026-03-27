import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ActivatedRoute, Router } from '@angular/router';

export interface LinkedCoupon {
  code: string;
  discountValue: string;
  couponType: string;
  expiryDate: string;
}

export interface BannerItem {
  url: string | null;
  label: string;
}

export interface EventDetails {
  id: string;
  eventName: string;
  status: 'Active' | 'Inactive' | 'Scheduled' | 'Expired' | 'Ended';
  promotionPeriod: { start: string; end: string };
  actualEventPeriod: { start: string; end: string };
  desktopBanners: BannerItem[];
  mobileBanners: BannerItem[];
  coupons: LinkedCoupon[];
  enabledImmediately: boolean;
  createdAt: string;
  lastModified: string;
}

@Component({
  selector: 'app-event-details-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, ConfirmDialogModule, ToastModule],
  providers: [ConfirmationService, MessageService],
  templateUrl: './event-details-page.html',
  styleUrls: ['./event-details-page.scss'],
})
export class EventDetailsPage implements OnInit {
  private titleService = inject(Title);

  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  event!: EventDetails;

  activeBannerTab: 'desktop' | 'mobile' = 'desktop';
  activeBannerIndex = 0;

  get activeBanners(): BannerItem[] {
    return this.activeBannerTab === 'desktop'
      ? this.event.desktopBanners
      : this.event.mobileBanners;
  }

  get activeBannerHint(): string {
    const count = this.activeBanners.length;
    const res = this.activeBannerTab === 'desktop' ? '1920×600px' : '750×400px';
    return count > 0
      ? `Showing banner ${this.activeBannerIndex + 1} of ${count} • ${res}`
      : `No ${this.activeBannerTab} banners uploaded`;
  }

  ngOnInit(): void {
    this.titleService.setTitle('Event Details | Pentacore');
    const id = this.route.snapshot.paramMap.get('events_id');
    const qp = this.route.snapshot.queryParamMap;

    const promotionParts = (qp.get('promotionPeriod') ?? 'MM/DD/YYYY to MM/DD/YYYY').split(' to ');
    const actualParts = (qp.get('actualEventPeriod') ?? 'MM/DD/YYYY to MM/DD/YYYY').split(' to ');

    this.event = {
      id: id ?? 'EVT-001',
      eventName: qp.get('name') ?? 'SUMMER SALE 2025',
      status: (qp.get('status') as EventDetails['status']) ?? 'Active',
      promotionPeriod: {
        start: promotionParts[0]?.trim() ?? 'MM/DD/YYYY',
        end: promotionParts[1]?.trim() ?? 'MM/DD/YYYY',
      },
      actualEventPeriod: {
        start: actualParts[0]?.trim() ?? 'MM/DD/YYYY',
        end: actualParts[1]?.trim() ?? 'MM/DD/YYYY',
      },
      desktopBanners: [
        { url: null, label: 'Banner 1' },
        { url: null, label: 'Banner 2' },
        { url: null, label: 'Banner 3' },
      ],
      mobileBanners: [
        { url: null, label: 'Banner 1' },
        { url: null, label: 'Banner 2' },
        { url: null, label: 'Banner 3' },
      ],
      coupons: [
        {
          code: 'MARINE10',
          discountValue: '10%',
          couponType: 'Fixed Amount Discount',
          expiryDate: 'MM/DD/YYYY',
        },
      ],
      enabledImmediately: true,
      createdAt: 'May 15, 2026',
      lastModified: 'May 20, 2026',
    };
  }

  onTabChange(tab: 'desktop' | 'mobile'): void {
    this.activeBannerTab = tab;
    this.activeBannerIndex = 0;
  }

  selectBanner(index: number): void {
    this.activeBannerIndex = index;
  }

  onEdit(): void {
    this.router.navigate(['/promotions/events/create'], {
      queryParams: { mode: 'edit', id: this.event.id },
    });
  }

  onToggleStatus(): void {
    const isActive = this.event.status === 'Active';
    this.confirmationService.confirm({
      message: `Are you sure you want to ${isActive ? 'deactivate' : 'activate'} "${this.event.eventName}"?`,
      header: isActive ? 'Deactivate Event' : 'Activate Event',
      icon: isActive ? 'pi pi-ban' : 'pi pi-check-circle',
      acceptLabel: 'Yes',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.event = { ...this.event, status: isActive ? 'Inactive' : 'Active' };
        this.messageService.add({
          severity: isActive ? 'warn' : 'success',
          summary: isActive ? 'Event Deactivated' : 'Event Activated',
          detail: `"${this.event.eventName}" has been ${isActive ? 'deactivated' : 'activated'}.`,
          life: 4000,
        });
      },
    });
  }

  onDelete(): void {
    this.confirmationService.confirm({
      message: `This will permanently delete "${this.event.eventName}" and all its linked coupons. This cannot be undone.`,
      header: 'Delete Event',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Event Deleted',
          detail: `"${this.event.eventName}" has been deleted.`,
          life: 4000,
        });
        this.router.navigate(['/promotions/events']);
      },
    });
  }

  goBack(): void {
    this.router.navigate(['/promotions/events']);
  }
}
