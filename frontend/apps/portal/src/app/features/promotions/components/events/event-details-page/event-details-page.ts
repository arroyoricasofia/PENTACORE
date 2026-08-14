import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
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
  status: 'active' | 'inactive' | 'scheduled' | 'expired' | 'ended';
  promotionPeriod: { start: string; end: string };
  actualEventPeriod: { start: string; end: string };
  desktopBanners: BannerItem[];
  mobileBanners: BannerItem[];
  coupons: LinkedCoupon[];
  enabledImmediately: boolean;
  createdAt: string;
  lastModified: string;
}

import { EventsApiService } from '../../../services/events-api';
import { Coupon, PromotionStatus, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-event-details-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, ConfirmDialogModule, ToastModule],
  providers: [MessageService],
  templateUrl: './event-details-page.html',
  styleUrls: ['./event-details-page.scss'],
})
export class EventDetailsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private eventApi = inject(EventsApiService);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  event: EventDetails | null = null;
  loading = false;

  activeBannerTab: 'desktop' | 'mobile' = 'desktop';
  activeBannerIndex = 0;

  get activeBanners(): BannerItem[] {
    if (!this.event) return [];
    return this.activeBannerTab === 'desktop'
      ? this.event.desktopBanners || []
      : this.event.mobileBanners || [];
  }

  get activeBannerHint(): string {
    if (!this.event) return 'No banners uploaded';
    const count = this.activeBanners.length;
    const res = this.activeBannerTab === 'desktop' ? '1920×600px' : '750×400px';
    return count > 0
      ? `Showing banner ${this.activeBannerIndex + 1} of ${count} • ${res}`
      : `No ${this.activeBannerTab} banners uploaded`;
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Event Details | ${this.brandThemeService.companyName()}`);
    const id = this.route.snapshot.paramMap.get('events_id');
    if (id) {
      this.loadEvent(id);
    }
  }

  loadEvent(id: string): void {
    this.loading = true;
    this.cdr.detectChanges();

    this.eventApi.get(id).subscribe({
      next: res => {
        const statusMap: Record<PromotionStatus, EventDetails['status']> = {
          [PromotionStatus.ACTIVE]: 'active',
          [PromotionStatus.INACTIVE]: 'inactive',
          [PromotionStatus.SCHEDULED]: 'scheduled',
          [PromotionStatus.ENDED]: 'ended',
        };

        this.event = {
          ...res,
          eventName: res.name,
          status: statusMap[res.status as PromotionStatus] || 'inactive',
          promotionPeriod: {
            start: new Date(res.promotionStart).toLocaleDateString(),
            end: new Date(res.promotionEnd).toLocaleDateString(),
          },
          actualEventPeriod: {
            start: new Date(res.eventStart).toLocaleDateString(),
            end: new Date(res.eventEnd).toLocaleDateString(),
          },
          coupons: (res.coupons || []).map((c: Coupon) => ({
            code: c.code,
            discountValue: c.percentageCoupon
              ? parseFloat(c.percentageCoupon.percentage) * 100 + '%'
              : '₱' + (c.valueCoupon?.value || '0'),
            couponType: c.couponType,
            expiryDate: c.validityEnd ? new Date(c.validityEnd).toLocaleDateString() : 'No expiry',
          })),
          desktopBanners: [],
          mobileBanners: [],
          enabledImmediately: res.status === PromotionStatus.ACTIVE,
          createdAt: res.createdAt || new Date().toISOString(),
          lastModified: res.updatedAt || res.createdAt || new Date().toISOString(),
        };
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: err => {
        console.error('Error loading event', err);
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  onTabChange(tab: 'desktop' | 'mobile'): void {
    this.activeBannerTab = tab;
    this.activeBannerIndex = 0;
  }

  selectBanner(index: number): void {
    this.activeBannerIndex = index;
  }

  onEdit(): void {
    if (!this.event) return;
    this.router.navigate(['/promotions/events/create'], {
      queryParams: { mode: 'edit', id: this.event.id },
    });
  }

  onToggleStatus(): void {
    if (!this.event) return;
    const currentEvent = this.event;
    const isActive = currentEvent.status === 'active';
    this.confirmationService.confirm({
      message: `Are you sure you want to ${isActive ? 'deactivate' : 'activate'} "${currentEvent.eventName}"?`,
      header: isActive ? 'Deactivate Event' : 'Activate Event',
      icon: isActive ? 'pi pi-ban' : 'pi pi-check-circle',
      acceptLabel: 'Yes',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.event = {
          ...currentEvent,
          status: isActive ? 'inactive' : 'active',
          enabledImmediately: !isActive,
        };
        this.messageService.add({
          severity: isActive ? 'warn' : 'success',
          summary: isActive ? 'Event Deactivated' : 'Event Activated',
          detail: `"${currentEvent.eventName}" has been ${isActive ? 'deactivated' : 'activated'}.`,
          life: 4000,
        });
      },
    });
  }

  onDelete(): void {
    if (!this.event) return;
    const currentEvent = this.event;
    this.confirmationService.confirm({
      message: `This will permanently delete "${currentEvent.eventName}" and all its linked coupons. This cannot be undone.`,
      header: 'Delete Event',
      icon: 'pi pi-exclamation-triangle',
      defaultFocus: 'none',
      acceptLabel: 'Yes, Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.eventApi.delete(currentEvent.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Event Deleted',
              detail: `"${currentEvent.eventName}" has been deleted.`,
              life: 4000,
            });
            this.router.navigate(['/promotions/events']);
          },
          error: err => {
            console.error('Error deleting event', err);
            this.messageService.add({
              severity: 'error',
              summary: 'Delete Failed',
              detail: 'Unable to delete event. Please try again.',
              life: 4000,
            });
          },
        });
      },
    });
  }

  goBack(): void {
    this.router.navigate(['/promotions/events']);
  }
}
